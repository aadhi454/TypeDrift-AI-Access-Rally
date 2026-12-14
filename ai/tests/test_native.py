"""Real model tests. Only an absent model installation permits skipping."""
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import numpy as np
from jsonschema import Draft7Validator

from accessrally_ocr import OcrEngine
from accessrally_ocr.contract import valid_scan
from accessrally_ocr.pipeline import RESAMPLE, canonical_logits, decode_ctc, decode_image

AI = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI))
from benchmark import render
from smoke import sign

MODELS = AI / "models/downloads"


@unittest.skipUnless(MODELS.is_dir(), "Install official models in ai/models/downloads")
class NativeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = OcrEngine(MODELS)
        if cls.engine.initialization_error:
            raise RuntimeError(cls.engine.initialization_error)
        cls.schema = Draft7Validator(json.loads((AI.parent / "shared/ocr.schema.json").read_text()))

    def test_repeated_scans_and_blank(self):
        with patch("openvino.Core.compile_model", side_effect=AssertionError("recompiled")):
            for phrase in ["TURN LEFT", "TURN LEFT", ""]:
                result = self.engine.scan(sign(phrase), str(uuid4()))
                self.assertTrue(valid_scan(result, self.schema))
                json.dumps(result, allow_nan=False)
                self.assertEqual(result["text"], phrase.lower())
                self.assertEqual(result["status"], "ok" if phrase else "no_text")
                self.assertEqual(result["metrics"]["device"], "CPU")
                self.assertEqual(len(result["metrics"]["models"]), 2 if phrase else 1)

    def test_faint_sign_with_low_scoring_words(self):
        result = self.engine.scan(render("Lift 88", 42, 115, 0.9), str(uuid4()))
        self.assertTrue(valid_scan(result, self.schema))
        self.assertEqual(result["text"], "lift 88")

    def test_real_digit_classes(self):
        for digits in ["01234", "56789", "001"]:
            image = decode_image(sign(digits)).convert("L")
            crop = image.crop(image.point(lambda p: 255-p).getbbox()).resize((128, 32), RESAMPLE)
            logits = self.engine._recognizer.infer({"imgs": np.asarray(crop, np.float32)[None, None]})["logits"]
            self.assertEqual(decode_ctc(canonical_logits(logits)), digits)
