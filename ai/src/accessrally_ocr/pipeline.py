"""Bounded image decoding, detector geometry and greedy CTC decoding."""
from io import BytesIO
import math

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_BYTES = 5 * 1024 * 1024
ALPHABET = "#0123456789abcdefghijklmnopqrstuvwxyz"
RESAMPLE = Image.Resampling.BILINEAR


class ScanError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def decode_image(data):
    if not isinstance(data, bytes) or not data:
        raise ScanError("BAD_IMAGE", "Expected nonempty image bytes.")
    if len(data) > MAX_BYTES:
        raise ScanError("TOO_LARGE", "Compressed image exceeds 5 MiB.")
    try:
        with Image.open(BytesIO(data)) as probe:
            if probe.format not in ("PNG", "JPEG"):
                raise ScanError("UNSUPPORTED", "Only PNG and JPEG are supported.")
            if probe.width * probe.height > 12_000_000:
                raise ScanError("TOO_LARGE", "Image exceeds 12 megapixels.")
            if getattr(probe, "is_animated", False):
                raise ScanError("UNSUPPORTED", "Animated images are unsupported.")
            if probe.format == "PNG" and not data.endswith(b"\x00\x00\x00\x00IEND\xaeB`\x82"):
                raise ScanError("BAD_IMAGE", "Incomplete PNG ending.")
            probe.verify()
        with Image.open(BytesIO(data)) as image:
            oriented = ImageOps.exif_transpose(image)
            if oriented.mode.startswith("I;16"):
                # Pillow's RGB conversion clips 16-bit intensities above 255.
                samples = np.asarray(oriented)
                gray = (samples >> 8).astype(np.uint8)
                transparent = oriented.info.get("transparency")
                if transparent is not None:
                    gray[samples == transparent] = 255
                return Image.fromarray(gray).convert("RGB")
            if oriented.has_transparency_data:
                rgba = oriented.convert("RGBA")
                rgb = Image.new("RGB", rgba.size, "white")
                rgb.paste(rgba, mask=rgba.getchannel("A"))
                return rgb
            return oriented.convert("RGB")
    except Image.DecompressionBombError:
        raise ScanError("TOO_LARGE", "Image exceeds safe decoding limits.") from None
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError, EOFError):
        raise ScanError("BAD_IMAGE", "Malformed or truncated image.") from None


def canonical_logits(raw):
    """Convert the pinned IR digit columns to the documented decoder alphabet."""
    if raw.shape != (16, 1, 37):
        raise ValueError("Invalid recognizer output shape")
    return raw[:, :, [0, 10, *range(1, 10), *range(11, 37)]]


def decode_ctc(logits):
    if logits.shape != (16, 1, len(ALPHABET)) or not np.isfinite(logits).all():
        raise ValueError("Invalid recognizer output")
    ids = logits[:, 0].argmax(axis=1)
    return "".join(ALPHABET[i] for pos, i in enumerate(ids)
                   if i and (pos == 0 or i != ids[pos - 1]))


def iou(a, b):
    overlap = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    area = lambda box: (box[2] - box[0]) * (box[3] - box[1])
    return overlap / (area(a) + area(b) - overlap)


def detections(boxes, labels, size):
    width, height = size
    if boxes.ndim != 2 or boxes.shape[1] != 5 or len(boxes) > 100 or labels.shape != (len(boxes),):
        raise ValueError("Invalid detector output")
    candidates = []
    for row, label in zip(boxes, labels):
        if label != 0 or not np.isfinite(row).all() or not 0.30 <= row[4] <= 1:
            continue
        x0, y0, x1, y1 = np.clip(row[:4].astype(float), 0, 704)
        if x1 <= x0 or y1 <= y0:
            continue
        box = (math.floor(x0 * width / 704), math.floor(y0 * height / 704),
               math.ceil(x1 * width / 704), math.ceil(y1 * height / 704))
        if box[2] - box[0] >= 2 and box[3] - box[1] >= 2:
            candidates.append((box, float(row[4])))
    selected = []
    for box, score in sorted(candidates, key=lambda item: (-item[1], item[0])):
        if all(iou(box, other) < 0.6 for other, _ in selected):
            selected.append((box, score))
            if len(selected) == 20:
                break
    # Anchor each line on its topmost word. Group by vertical overlap.
    pending = sorted(selected, key=lambda item: (item[0][1], item[0][0]))
    while pending:
        anchor = pending[0][0]
        line, rest = [], []
        for item in pending:
            box = item[0]
            overlap = min(anchor[3], box[3]) - max(anchor[1], box[1])
            same_line = overlap >= 0.5 * min(anchor[3]-anchor[1], box[3]-box[1])
            (line if same_line else rest).append(item)
        yield from sorted(line, key=lambda item: item[0])
        pending = rest
