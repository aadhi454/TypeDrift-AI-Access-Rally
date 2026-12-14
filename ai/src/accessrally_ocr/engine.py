"""Synchronous, single-flight CPU OCR."""
import os
from pathlib import Path
import re
from threading import Lock
from time import perf_counter

import numpy as np

from .models import DETECTOR, RECOGNIZER, manifest, verified
from .pipeline import RESAMPLE, ScanError, canonical_logits, decode_ctc, decode_image, detections

UUID = re.compile(r"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")


def milliseconds(start):
    return (perf_counter() - start) * 1000


def compile_pair(core, directory, entry, ports):
    import openvino as ov

    name = entry["name"]
    for file in entry["files"]:
        if not verified(directory / file["filename"], file):
            raise ScanError("MODEL_UNAVAILABLE", f"Missing or damaged {file['filename']}.")
    model = core.read_model(directory / (name + ".xml"))
    actual = {p.any_name: (str(p.partial_shape), p.element_type)
              for p in model.inputs + model.outputs}
    if actual != ports:
        raise ScanError("MODEL_UNAVAILABLE", f"Unexpected port metadata for {name}.")
    compiled = core.compile_model(model, "CPU", {"NUM_STREAMS": "1", "INFERENCE_NUM_THREADS": 2})
    devices = compiled.get_property(ov.properties.execution_devices)
    if list(devices) != ["CPU"]:
        raise ScanError("MODEL_UNAVAILABLE", "CPU execution could not be verified.")
    return compiled.create_infer_request(), devices[0]


def infer(request, tensor):
    # OpenVINO owns a copy of the input. Clear resized pixels between scans.
    try:
        return request.infer(tensor, share_inputs=False, share_outputs=False)
    finally:
        request.get_input_tensor().data.fill(0)


class OcrEngine:
    def __init__(self, model_dir, device="CPU"):
        self._lock = Lock()
        self.initialization_error = None
        start = perf_counter()
        try:
            if device != "CPU":
                raise ScanError("MODEL_UNAVAILABLE", "This engine requires CPU execution.")
            os.environ["OPENVINO_TELEMETRY_OPTOUT"] = "1"
            import openvino as ov
            core = ov.Core()
            entries = {m["name"]: m for m in manifest()["models"]}
            directory = Path(model_dir).resolve()
            f32 = ov.Type.f32
            self._detector, self.device = compile_pair(core, directory, entries[DETECTOR], {
                "image": ("[1,3,704,704]", f32), "boxes": ("[..100,5]", f32),
                "labels": ("[..100]", ov.Type.i64)})
            self._recognizer, _ = compile_pair(core, directory, entries[RECOGNIZER], {
                "imgs": ("[1,1,32,128]", f32), "logits": ("[16,1,37]", f32)})
        except ScanError as exc:
            self.initialization_error = str(exc)
        except (ImportError, OSError, RuntimeError, ValueError, KeyError):
            self.initialization_error = "Cannot initialize the pinned OpenVINO runtime and CPU models."
        self.initialization_ms = milliseconds(start)

    def scan(self, image_bytes, request_id):
        start = perf_counter()
        if not isinstance(request_id, str) or not UUID.fullmatch(request_id):
            raise ValueError("Expected a canonical hyphenated UUID.")
        result = dict(version=1, requestId=request_id, source="openvino", status="error",
                      image=None, regions=[], text="", metrics=None, error=None)
        if not self._lock.acquire(blocking=False):
            result["error"] = dict(code="BUSY", message="A scan is in progress.")
            return result
        try:
            image = decode_image(image_bytes)
            width, height = image.size
            result["image"] = dict(width=width, height=height)
            if self.initialization_error:
                raise ScanError("MODEL_UNAVAILABLE", self.initialization_error)
            detect_start = perf_counter()
            rgb = np.asarray(image.resize((704, 704), RESAMPLE))
            tensor = np.ascontiguousarray(rgb[:, :, ::-1].transpose(2, 0, 1)[None], dtype=np.float32)
            outputs = infer(self._detector, tensor)
            crops = list(detections(outputs["boxes"], outputs["labels"], image.size))
            detection_ms = milliseconds(detect_start)
            recognize_start = perf_counter()
            regions = []
            for box, score in crops:
                word = image.crop(box).convert("L").resize((128, 32), RESAMPLE)
                tensor = np.asarray(word, dtype=np.float32)[None, None]
                text = decode_ctc(canonical_logits(infer(self._recognizer, tensor)["logits"]))
                if text:
                    x0, y0, x1, y1 = box
                    regions.append(dict(box=[x0/width, y0/height, x1/width, y1/height],
                                        text=text, detectionScore=score))
            recognition_ms = milliseconds(recognize_start) if crops else 0.0
            result.update(status="ok" if regions else "no_text", regions=regions,
                          text=" ".join(region["text"] for region in regions))
            result["metrics"] = dict(device=self.device, models=[DETECTOR, RECOGNIZER] if crops else [DETECTOR],
                                     detectionMs=detection_ms, recognitionMs=recognition_ms,
                                     totalMs=milliseconds(start))
        except ScanError as exc:
            result["error"] = dict(code=exc.code, message=str(exc))
        except RuntimeError:
            result["error"] = dict(code="MODEL_UNAVAILABLE", message="CPU inference failed.")
        except Exception:
            result["error"] = dict(code="INTERNAL", message="Image processing failed.")
        finally:
            self._lock.release()
        return result
