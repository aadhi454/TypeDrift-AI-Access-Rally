"""Read the installed manifest or the editable source-tree copy."""
import hashlib
import json
import sysconfig
from pathlib import Path

DETECTOR = "horizontal-text-detection-0001"
RECOGNIZER = "text-recognition-0014"


def manifest():
    source = Path(__file__).resolve().parents[2] / "model-manifest.json"
    installed = Path(sysconfig.get_path("data")) / "share/accessrally-ocr/model-manifest.json"
    return json.loads((source if source.is_file() else installed).read_text("utf-8"))


def verified(path, entry):
    if not path.is_file() or path.stat().st_size != entry["size"]:
        return False
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest() == entry["sha256"]
