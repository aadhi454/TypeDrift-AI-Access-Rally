import json
import unittest
from pathlib import Path

from accessrally_ocr.contract import normalize_reference, valid_scan
from jsonschema import Draft7Validator

SHARED = Path(__file__).resolve().parents[2] / "shared"


def fixtures(name):
    return json.loads((SHARED / "fixtures" / f"{name}.json").read_text())


class ContractTests(unittest.TestCase):
    validator = Draft7Validator(json.loads((SHARED / "ocr.schema.json").read_text()))

    def test_contract(self):
        for name, expected in [("valid", True), ("invalid", False)]:
            for index, value in enumerate(fixtures(name)):
                with self.subTest(name=name, index=index):
                    self.assertEqual(valid_scan(value, self.validator), expected)

    def test_nonfinite(self):
        value = next(v for v in fixtures("valid") if v["metrics"])
        for timing in [float("nan"), float("inf"), -float("inf")]:
            value["metrics"]["totalMs"] = timing
            self.assertFalse(valid_scan(value, self.validator))

    def test_normalization(self):
        for text, expected in fixtures("normalization"):
            with self.subTest(text=text):
                if expected is None:
                    with self.assertRaises(ValueError):
                        normalize_reference(text)
                else:
                    self.assertEqual(normalize_reference(text), expected)
