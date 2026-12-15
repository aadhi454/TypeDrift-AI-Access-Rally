"""Fetch the four pinned Open Model Zoo IR files or verify an offline installation."""
import argparse
import hashlib
from http.client import HTTPException
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen

from accessrally_ocr.models import DETECTOR, RECOGNIZER, manifest, verified


def acquire(directory, verify_only=False):
    directory.mkdir(parents=True, exist_ok=True)
    for model in manifest()["models"]:
        name = model["name"]
        if name not in (DETECTOR, RECOGNIZER):
            raise ValueError("Unexpected model")
        for entry in model["files"]:
            filename = entry["filename"]
            if filename not in (name + ".xml", name + ".bin"):
                raise ValueError("Unexpected filename")
            destination = directory / filename
            if verified(destination, entry):
                continue
            if verify_only:
                raise ValueError(f"Missing or damaged {filename}")
            url = entry["source"]
            if url != f"https://storage.openvinotoolkit.org/repositories/open_model_zoo/2023.0/models_bin/1/{name}/FP16/{filename}":
                raise ValueError("Unexpected download location")
            for attempt in range(3):
                temp = None
                try:
                    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as out:
                        temp = Path(out.name)
                        with urlopen(url, timeout=30) as response:
                            data = response.read(entry["size"] + 1)
                        if hashlib.sha384(data).hexdigest() != entry["upstreamSha384"]:
                            raise ValueError("Upstream hash mismatch")
                        out.write(data)
                    if not verified(temp, entry):
                        raise ValueError("Size or SHA256 mismatch")
                    temp.replace(destination)
                    break
                except (OSError, ValueError, HTTPException):
                    if attempt == 2:
                        raise
                    time.sleep(1 + attempt)
                finally:
                    if temp:
                        temp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    acquire(args.directory, args.verify_only)
