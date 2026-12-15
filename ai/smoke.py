"""Generate original sign images and measure real scans. References stay in this harness."""
import argparse
from io import BytesIO
import json
from pathlib import Path
from uuid import uuid4

from PIL import Image, ImageDraw, ImageFont
from jsonschema import Draft7Validator

from accessrally_ocr import OcrEngine
from accessrally_ocr.contract import valid_scan

DEVELOPMENT = ["TURN LEFT", "SAFE ROUTE", "GATE 42", "KEEP CLEAR", "LEVEL 100"]
HELD_OUT = "DOCK 73"


def sign(text):
    canvas = Image.new("RGB", (750, 420), "white")
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.load_default(size=64)
    draw.text((375, 210), text, fill="black", font=font, anchor="mm")
    stream = BytesIO()
    canvas.save(stream, format="PNG")
    return stream.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model_dir", type=Path)
    parser.add_argument("--save-images", type=Path)
    args = parser.parse_args()
    schema = Path(__file__).resolve().parents[1] / "shared/ocr.schema.json"
    validator = Draft7Validator(json.loads(schema.read_text()))
    engine = OcrEngine(args.model_dir)
    print(json.dumps(dict(initializationMs=engine.initialization_ms)))
    passed = True
    for index, reference in enumerate([*DEVELOPMENT, HELD_OUT, ""]):
        data = sign(reference)
        if args.save_images:
            args.save_images.mkdir(parents=True, exist_ok=True)
            (args.save_images / f"sign-{index}.png").write_bytes(data)
        result = engine.scan(data, str(uuid4()))
        passed &= valid_scan(result, validator) and result["status"] == ("ok" if reference else "no_text")
        print(json.dumps(dict(reference=reference, result=result), allow_nan=False))
    return int(not passed)


if __name__ == "__main__":
    raise SystemExit(main())
