# ScanResult v1

The JSON Schema defines the wire fields. Use isScanResult in TypeScript, or
valid_scan(value, Draft7Validator(schema)) in Python with shared/ocr.schema.json.
The runtime validators additionally require positive box area and finite values.
Boxes use image-relative left, top, right and bottom edges in [0, 1].
Dimensions are positive safe integers in pixels. Scores are nullable probabilities.
Timings are nonnegative milliseconds. Use canonical hyphenated UUID strings.

An ok result carries recognized text and at least one region. no_text carries
empty text and regions. Both have a null error. Native results with either
status carry measured device, model and timing information. An error carries
a supported code and message, empty text and regions. Curated and mock metrics
are always null. Numeric values in contract fixtures are synthetic test inputs.

Race references accept ASCII letters, digits and ASCII whitespace. Lowercase
letters, trim and collapse whitespace to one space. Reject empty results,
punctuation and Unicode before case conversion.

## A1 native interface

```python
from accessrally_ocr import OcrEngine

engine = OcrEngine(model_dir=model_dir, device="CPU")
result = engine.scan(image_bytes, request_id)
```

A1 implements this interface. P0 supplies validation only.

## Future local transport

The Windows application binds exclusively to 127.0.0.1. Validate Host against
the bound address and port, validate browser Origin against the application
origin, and require a per-session token on scan and quit. Bootstrap the token
through the trusted local launch/session flow.

- GET /api/v1/session returns local session capabilities.
- POST /api/v1/scan accepts raw image/png or image/jpeg bytes, up to 5 MiB
  (5,242,880 bytes), with X-Request-Id (UUID) and X-Session-Token headers.
  Reject remote image URLs. Return a v1 ScanResult correlated by requestId.
- POST /api/v1/quit ends the authenticated local session.

The future browser deployment uses labeled Curated practice mode and bundled
missions. Only the local Windows application may select native inference.
