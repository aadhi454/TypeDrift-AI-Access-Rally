"""Fixed A2 and A3 synthetic evaluation corpora. Run from a checkout of the AI package."""
import argparse
from collections import Counter
import hashlib
from io import BytesIO
import json
from math import ceil
from pathlib import Path
import platform
from statistics import median
from time import perf_counter
from uuid import uuid4

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from accessrally_ocr import OcrEngine
from accessrally_ocr.contract import normalize_reference
from accessrally_ocr.models import manifest

# Text, font pixels, foreground intensity (background 245), Gaussian blur radius.
SIGNS = [
    ("BAY 008", 60, 30, 0), ("SCHOOL ZONE", 50, 76, 0.6),
    ("Cross Here", 42, 40, 0.9), ("TRACK 55", 52, 115, 1.0),
    ("SLOW AHEAD", 64, 15, 0), ("HILL 303", 44, 125, 0.7),
    ("BUS STOP 9", 48, 80, 0.5), ("GREEN LANE", 58, 40, 0.2),
    ("Speed 20", 38, 128, 1.2), ("WEST RAMP", 56, 65, 0.4),
    ("ROOM 111", 46, 90, 0.8), ("Bridge 64", 40, 105, 1.0),
]


def render(text, size, ink, blur):
    image = Image.new("L", (750, 420), 245)
    ImageDraw.Draw(image).text((375, 210), text, font=ImageFont.load_default(size),
                               anchor="mm", fill=ink)
    stream = BytesIO()
    image.filter(ImageFilter.GaussianBlur(blur)).save(stream, format="PNG")
    return stream.getvalue()


def distance(reference, actual):
    row = list(range(len(actual) + 1))
    for i, char in enumerate(reference, 1):
        following = [i]
        for j, other in enumerate(actual, 1):
            following.append(min(row[j] + 1, following[-1] + 1, row[j-1] + (char != other)))
        row = following
    return row[-1]


def latency(values):
    if not values:
        return None
    return {"median": median(values), "p95": sorted(values)[ceil(.95 * len(values)) - 1]}


# A3 release evaluation. These signs are separate from both A2 and tuning.
RELEASE_SIGNS = [
    ("PORT 07", 60, 30, 0), ("YELLOW PATH", 50, 76, 0.6),
    ("Wait Here", 42, 40, 0.9), ("ZONE 66", 52, 115, 1.0),
    ("MAIN STREET", 64, 15, 0), ("BLOCK 404", 44, 125, 0.7),
    ("CAR PARK 2", 48, 80, 0.5), ("MILL ROAD", 58, 40, 0.2),
    ("Limit 35", 38, 128, 1.2), ("EAST WING", 56, 65, 0.4),
    ("UNIT 222", 46, 90, 0.8), ("Floor 81", 40, 105, 1.0),
]


def run(directory, corpus="a2"):
    engine = OcrEngine(directory)
    if engine.initialization_error:
        raise RuntimeError(engine.initialization_error)
    import openvino as ov
    warmup = render("TURN LEFT", 64, 0, 0)
    for _ in range(2):
        if engine.scan(warmup, str(uuid4()))["status"] != "ok":
            raise RuntimeError("Two-model warm-up failed")
    records = []
    samples = [(normalize_reference(spec[0]), render(*spec)) for spec in (RELEASE_SIGNS if corpus == "a3" else SIGNS)]
    for repeat in range(2):
        for reference, image in samples:
            request_id = str(uuid4())
            start = perf_counter()
            result = engine.scan(image, request_id)
            wall_ms = (perf_counter() - start) * 1000
            actual = " ".join(result["text"].lower().split())
            records.append(dict(repeat=repeat+1, reference=reference, actual=actual,
                                status=result["status"], error=result["error"], wallMs=wall_ms,
                                edits=distance(reference, actual), metrics=result["metrics"]))
    counts = Counter(r["status"] for r in records)
    edits = sum(r["edits"] for r in records)
    chars = sum(len(r["reference"]) for r in records)
    exact = sum(r["reference"] == r["actual"] for r in records)
    times = {key: latency([r["metrics"][key] for r in records if r["metrics"]])
             for key in ("totalMs", "detectionMs", "recognitionMs")}
    times["wallMs"] = latency([r["wallMs"] for r in records])
    hashes = {}
    for model in manifest()["models"]:
        for entry in model["files"]:
            with (directory / entry["filename"]).open("rb") as file:
                hashes[entry["filename"]] = hashlib.file_digest(file, "sha256").hexdigest()
    return dict(corpus=corpus, cpu=ov.Core().get_property("CPU", "FULL_DEVICE_NAME"), os=platform.platform(),
                openvino=ov.__version__, device=engine.device, sha256=hashes, signs=len(samples),
                warmupScans=2, measuredScans=len(records), exact=exact, accuracy=exact/len(records),
                edits=edits, referenceChars=chars, cer=edits/chars, mismatches=len(records)-exact,
                noText=counts["no_text"], errors=counts["error"], latency=times, scans=records)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model_dir", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--corpus", choices=["a2", "a3"], default="a2")
    args = parser.parse_args()
    report = run(args.model_dir, args.corpus)
    data = json.dumps(report, indent=2, allow_nan=False) + "\n"
    if args.output:
        args.output.write_text(data, encoding="utf-8")
    else:
        print(data, end="")
    raise SystemExit(int(report["errors"] > 0))
