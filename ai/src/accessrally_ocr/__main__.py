import argparse
import json
from pathlib import Path
from uuid import uuid4

from . import OcrEngine
from .pipeline import MAX_BYTES


def main():
    parser = argparse.ArgumentParser(description="Scan one local image on CPU")
    parser.add_argument("model_dir", type=Path)
    parser.add_argument("image", type=Path)
    parser.add_argument("--request-id", default=str(uuid4()))
    args = parser.parse_args()
    try:
        with args.image.open("rb") as stream:
            data = stream.read(MAX_BYTES + 1)
        result = OcrEngine(args.model_dir).scan(data, args.request_id)
    except (OSError, ValueError):
        parser.error("Unreadable image or invalid UUID.")
    print(json.dumps(result, allow_nan=False))
    return int(result["status"] == "error")


if __name__ == "__main__":
    raise SystemExit(main())
