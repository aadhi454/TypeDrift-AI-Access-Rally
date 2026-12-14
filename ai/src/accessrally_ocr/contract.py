"""Validate decoded ScanResult values with the caller's shared v1 schema."""
import re

from jsonschema import Draft7Validator


def valid_scan(value, validator: Draft7Validator) -> bool:
    if not validator.is_valid(value):
        return False
    for region in value["regions"]:
        x0, y0, x1, y1 = region["box"]
        if not (x0 < x1 and y0 < y1):
            return False
        score = region["detectionScore"]
        if score is not None and not 0 <= score <= 1:
            return False
    metrics = value["metrics"]
    return metrics is None or all(
        0 <= metrics[key] <= float.fromhex("0x1.fffffffffffffp1023")
        for key in ("detectionMs", "recognitionMs", "totalMs")
    )


def normalize_reference(text: str) -> str:
    if re.search(r"[^A-Za-z0-9 \t-\r]", text):
        raise ValueError("Unsupported reference character")
    result = " ".join(text.lower().split())
    if not result:
        raise ValueError("Empty reference")
    return result
