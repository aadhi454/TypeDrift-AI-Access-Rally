from io import BytesIO
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Event
import tempfile
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

from accessrally_ocr import OcrEngine
from accessrally_ocr.pipeline import MAX_BYTES, canonical_logits, decode_ctc, decode_image, detections

ID = "01234567-89AB-CDEF-0123-456789ABCDEF"


def encoded(fmt="PNG", mode="RGB", size=(20, 10), **kwargs):
    stream = BytesIO()
    Image.new(mode, size).save(stream, format=fmt, **kwargs)
    return stream.getvalue()


class DecoderTests(unittest.TestCase):
    def test_classes(self):
        for ids, expected in [([], ""), ([11, 11], "a"), ([11, 0, 11], "aa"),
                              (list(range(1, 11)), "0123456789"), ([11, 36], "az")]:
            with self.subTest(ids=ids):
                logits = np.eye(37)[ids + [0] * (16 - len(ids))][:, None]
                self.assertEqual(decode_ctc(logits), expected)

    def test_invalid_logits(self):
        for tensor in [np.empty((0, 1, 37)), np.zeros((16, 1, 38)), np.full((16, 1, 37), np.nan)]:
            with self.assertRaises(ValueError):
                decode_ctc(tensor)

    def test_raw_digit_order(self):
        raw = np.eye(37)[[10, *range(1, 10), *([0] * 6)]][:, None]
        self.assertEqual(decode_ctc(canonical_logits(raw)), "0123456789")


class InputTests(unittest.TestCase):
    def test_orientation(self):
        exif = Image.Exif()
        exif[274] = 6
        self.assertEqual(decode_image(encoded("JPEG", exif=exif)).size, (10, 20))

    def test_grayscale_alpha(self):
        for mode in ["L", "RGBA"]:
            image = decode_image(encoded(mode=mode))
            self.assertEqual(image.mode, "RGB")
            if mode == "RGBA":
                self.assertEqual(image.getpixel((0, 0)), (255, 255, 255))

    def test_16bit_png_preserves_contrast_and_transparency(self):
        stream = BytesIO()
        samples = np.array([[0, 16384, 32768, 65535]], dtype=np.uint16)
        Image.fromarray(samples).save(stream, "PNG", transparency=16384)
        image = decode_image(stream.getvalue())
        self.assertEqual(list(image.convert("L").get_flattened_data()), [0, 255, 128, 255])

    def test_error_responses(self):
        with tempfile.TemporaryDirectory() as directory:
            engine = OcrEngine(directory)
            animated = encoded(save_all=True, append_images=[Image.new("RGB", (20, 10), "red")])
            for data, code in [(b"", "BAD_IMAGE"), (b"noise", "BAD_IMAGE"),
                               (encoded()[:40], "BAD_IMAGE"), (encoded("JPEG")[:-10], "BAD_IMAGE"),
                               (encoded("GIF"), "UNSUPPORTED"), (animated, "UNSUPPORTED"),
                               (bytes(MAX_BYTES + 1), "TOO_LARGE"),
                               (encoded(mode="1", size=(4000, 3001)), "TOO_LARGE"),
                               (encoded(), "MODEL_UNAVAILABLE")]:
                with self.subTest(code=code):
                    result = engine.scan(data, ID)
                    self.assertEqual(result["requestId"], ID)
                    self.assertEqual(result["error"]["code"], code)
                    self.assertEqual(result["regions"], [])
                    self.assertIsNone(result["metrics"])

    def test_busy_and_release_after_exception(self):
        with tempfile.TemporaryDirectory() as directory:
            engine = OcrEngine(directory)
            with engine._lock:
                self.assertEqual(engine.scan(b"", ID)["error"]["code"], "BUSY")
            with patch("accessrally_ocr.engine.decode_image", side_effect=ArithmeticError):
                self.assertEqual(engine.scan(b"", ID)["error"]["code"], "INTERNAL")
            self.assertEqual(engine.scan(b"", ID)["error"]["code"], "BAD_IMAGE")
            with self.assertRaises(ValueError):
                engine.scan(b"", "invalid")

    def test_overlapping_calls(self):
        entered, release = Event(), Event()

        def blocked_decode(data):
            entered.set()
            release.wait(5)
            return decode_image(data)

        with tempfile.TemporaryDirectory() as directory, ThreadPoolExecutor(1) as pool:
            engine = OcrEngine(directory)
            with patch("accessrally_ocr.engine.decode_image", side_effect=blocked_decode):
                first = pool.submit(engine.scan, encoded(), ID)
                try:
                    self.assertTrue(entered.wait(3))
                    self.assertEqual(engine.scan(encoded(), ID)["error"]["code"], "BUSY")
                finally:
                    release.set()
                self.assertEqual(first.result(timeout=5)["error"]["code"], "MODEL_UNAVAILABLE")

    def test_corrupt_pair(self):
        with tempfile.TemporaryDirectory() as directory:
            Path(directory, "horizontal-text-detection-0001.xml").write_text("broken")
            self.assertIn("damaged", OcrEngine(directory).initialization_error)


class GeometryTests(unittest.TestCase):
    def test_scale_clip_filter_order(self):
        rows = np.array([[352, 5, 710, 105, .8], [-1, 8, 100, 101, .9],
                         [0, 200, 100, 300, .7], [0, 200, 100, 300, .65],
                         [0, 0, 0, 10, .99], [0, np.nan, 5, 10, .9], [3, 3, 5, 6, .2]])
        boxes = list(detections(rows, np.zeros(len(rows)), (352, 704)))
        self.assertEqual([box for box, _ in boxes],
                         [(0, 8, 50, 101), (176, 5, 352, 105), (0, 200, 50, 300)])

    def test_region_limit(self):
        rows = np.array([[i*10, 0, i*10+8, 10, .8] for i in range(30)])
        self.assertEqual(len(list(detections(rows, np.zeros(30), (704, 704)))), 20)
