# Native OCR for Developer C

Use one long-lived engine per application. Pass the trusted absolute model
directory and image bytes. A malformed request ID raises ValueError before
acquiring the engine lock. Preserve the client's canonical UUID spelling.
A structured v1 result is returned for all ordinary scan outcomes.

```python
from accessrally_ocr import OcrEngine

engine = OcrEngine(model_dir=model_directory, device="CPU")
result = engine.scan(image_bytes, request_id)
```

Inspect engine.initialization_error (safe summary or None) and
engine.initialization_ms at startup. Missing, damaged or incompatible models
yield MODEL_UNAVAILABLE on a valid image. The directory holds the XML and BIN
for each name in model-manifest.json, all four files directly under the same
directory. Initialization verifies file digests, port metadata and CPU execution
and creates one reusable inference request per model. One scan runs at a time.
Overlaps immediately return BUSY. Disconnecting an HTTP client does not cancel
the in-flight CPU operation. The caller manages transport timeouts.

## Install and reproduce on Linux

From the repository root with uv 0.13.15, use the existing environment or
create it once with `uv venv --python 3.11.18 .venv`.

```bash
uv pip sync --python .venv/bin/python --require-hashes ai/requirements.lock.txt
uv pip install --python .venv/bin/python --no-deps ./ai
.venv/bin/python ai/setup_models.py ai/models/downloads
.venv/bin/python ai/setup_models.py ai/models/downloads --verify-only
PYTHONPATH=ai/src .venv/bin/python -m unittest discover -s ai/tests
.venv/bin/python ai/smoke.py ai/models/downloads --save-images ai/tmp/signs
.venv/bin/python -m accessrally_ocr ai/models/downloads ai/tmp/signs/sign-0.png
```

After setup, verification, tests and scans can run offline. CLI exit codes are
0 for ok/no_text, 1 for a structured scan error and 2 for invalid arguments
or an unreadable input path. Only the CLI reads a caller-selected local file.
The engine accepts bytes, never stores them on disk, disables OpenVINO telemetry
before runtime initialization and sends no image or recognized text elsewhere.

## Omen validation in PowerShell

Run in a clean clone after Developer A publishes the reviewed feature branch.
Use uv 0.13.15. Confirm the printed SHA against the reviewed revision. Stop if
any native command exits nonzero. PowerShell 7.3+ can enforce this as follows.

```powershell
$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $true
git fetch origin feature/ai-engine
git switch feature/ai-engine
git pull --ff-only origin feature/ai-engine
git rev-parse HEAD
uv venv --python 3.11.18 .venv
$py = ".\.venv\Scripts\python.exe"
uv pip sync --python $py --require-hashes ai/requirements.lock.txt
uv pip install --python $py --reinstall --no-deps ./ai
& $py ai/setup_models.py ai/models/downloads
& $py ai/setup_models.py ai/models/downloads --verify-only
& $py -m unittest discover -s ai/tests
New-Item -ItemType Directory -Force ai/tmp/evidence | Out-Null
Get-CimInstance Win32_Processor | Select-Object Name | Out-File ai/tmp/evidence/cpu.txt
Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,OSArchitecture | Out-File ai/tmp/evidence/os.txt
$env:OPENVINO_TELEMETRY_OPTOUT = "1"
& $py -c "import openvino as ov,sys; print(sys.version, ov.__version__, ov.Core().get_property('CPU','FULL_DEVICE_NAME'))" | Tee-Object ai/tmp/evidence/runtime.txt
& $py ai/smoke.py ai/models/downloads --save-images ai/tmp/signs | Tee-Object ai/tmp/evidence/smoke.jsonl
& $py ai/benchmark.py ai/models/downloads --corpus a3 --output ai/tmp/evidence/benchmark-a3-windows.json
& $py -m accessrally_ocr ai/models/downloads ai/tmp/signs/sign-0.png
$novel = Read-Host "Path to an authorized novel PNG or JPEG of a printed sign"
& $py -m accessrally_ocr ai/models/downloads $novel | Tee-Object ai/tmp/evidence/novel.json
```

Inspect novel.json and smoke.jsonl for actual text, CPU device, model list and
timings. Retain evidence only for images authorized for recording. The universal
lock resolves binary wheels for Windows x64 CPython 3.11. Execution, native
library discovery in a packaged executable and performance on the Omen are pending.

## Image, model and timing conventions

The limits are 5 MiB compressed and 12 million decoded pixels. Send static PNG
or JPEG. Decode applies EXIF orientation and composites transparency over white.
Display the image with that same orientation. Boxes are normalized to its
oriented width and height. BAD_IMAGE covers empty or malformed data, TOO_LARGE
covers either size limit, and UNSUPPORTED covers recognized unsupported formats
and animation. Internal processing faults return INTERNAL.

The detector receives bilinear BGR float32 pixels on the 0–255 scale stretched
to 704 square. Its boxes and labels outputs have a dynamic first dimension
capped at 100. Coordinates are detector pixels. The engine clips and scales
each axis independently, rounds crop edges outward, and drops crops smaller
than two pixels on either axis. Retain label zero and scores at least 0.30
(see the A3 experiments below). Scores
describe detection only. Suppress duplicate boxes at IoU 0.6 and retain at
most the 20 highest scoring words. Group words sharing at least half the
shorter vertical span with the current topmost word, then sort left to right.
This targets short horizontal signs. Multi-column layouts and rotated text
are outside the validated use case. [Detector model card](https://docs.openvino.ai/2023.3/omz_models_model_horizontal_text_detection_0001.html)

The recognizer consumes a grayscale 32 by 128 crop at the same pixel scale.
Its 16 time steps each contain 37 float32 class values. The model card gives
the decoder alphabet as #0123456789abcdefghijklmnopqrstuvwxyz. Direct probes
of the pinned IR for 01234, 56789 and 001 established that raw column 10
represents zero and raw columns 1–9 represent their corresponding digits.
We reorder those columns into decoder order, collapse adjacent argmax IDs
and remove blank ID 0. Letters 11–36 retain their order. The real digit test
guards this artifact-specific mapping. [Recognizer model card](https://docs.openvino.ai/2023.3/omz_models_model_text_recognition_0014.html)

Detection timing includes detector preprocessing, inference and box selection.
Recognition includes cropping, preprocessing, inference, decoding and region
assembly. It is zero when there are no crops. Total includes image decoding
and response assembly and excludes initialization and JSON serialization.
Metrics list the verified model identities actually executed during that scan.

## Evidence and packaging

See smoke-linux.jsonl for the original Linux measurements and complete v1
results from five development signs, a held-out sign and a blank image.
The harness generates original signs with the Aileron subset embedded in
Pillow's default font. The author permits redistribution. [Font provenance](https://dotcolon.net/fonts/aileron/)

Ship the installed accessrally_ocr package and its share/accessrally-ocr
manifest, pinned Python runtime dependencies, OpenVINO native libraries and
Intel CPU plugin, and Pillow image codecs. Supply the four verified IR files
in a trusted application-controlled directory after license review. Keep the
runtime layout of the wheels when collecting DLLs. Test the complete install
on a clean Windows system. Smoke generation, test fixtures and reference text
are development tools. The engine has no dependency on them.

The pyproject declares direct dependencies, uv.lock resolves them, and
requirements.lock.txt is the hashed CI export. requirements-a1.txt includes
that export. The installed runtime uses Python 3.11.18, OpenVINO 2025.4.0,
NumPy 2.2.6 and Pillow 12.2.0. Each model-specific upstream manifest names the
OMZ license; preserve license text and applicable attribution when preparing
distribution. Team review of bundled resources remains pending.

## A2 held-out benchmark

After the installation and model verification above, run from the repository
root. Reinstall the reviewed AI package when updating an existing installation.

Linux (create ai/tmp first): `.venv/bin/python ai/benchmark.py ai/models/downloads --output ai/tmp/benchmark.json`

Omen PowerShell, after the Omen setup and evidence-directory step above:

```powershell
& $py ai/benchmark.py ai/models/downloads --output ai/tmp/evidence/benchmark-windows.json
Get-Content ai/tmp/evidence/benchmark-windows.json -Raw | ConvertFrom-Json | Select-Object cpu,os,device,measuredScans,accuracy,cer,latency
```

The fixed corpus uses 12 previously unseen signs, 38–64 pixel lettering,
several foreground intensities and 0–1.2 pixel Gaussian blur. The harness
renders them in memory with Pillow's bundled font. Only image bytes and a
UUID reach scan(). Two separate development-sign warm-ups precede two serial
passes over the same corpus. Timing excludes generation, scoring and compilation.
Median and nearest-rank p95 are reported for native stages and total, with a
separate wall-clock measurement for every call. Native timings require returned
metrics. Accuracy includes every call. CER sums Levenshtein edits over the sum of
reference lengths, including internal spaces, after lowercasing, trimming and
collapsing whitespace. Empty outputs count as full deletions.

On the Intel i5-6200U Linux CPU with OpenVINO 2025.4.0, 16/24 scans matched
exactly (8/12 unique signs). CER was 48/216 or 22.22%. Both passes missed words
in SCHOOL ZONE, HILL 303 and BUS STOP 9. ROOM 111 returned no_text twice.
There were zero structured errors. Native median/p95 milliseconds were
213.13/247.80 total, 178.66/207.58 detection and 34.52/41.15 recognition.
The two runs per image measure repeatability; they do not increase corpus
diversity. This single-font synthetic corpus does not establish camera-photo
accuracy. The Linux report contains per-scan text, metrics and model hashes.
Windows hardware measurements remain pending. [Linux report](benchmark-linux.json)

## A3 detector calibration and release evaluation

Eight separate development signs (NORTH POST, Lift 88, DOOR 202, Rail Line 4,
STILL WATER, LOOP 99, PASS POINT and WALK HERE) were scanned with the pinned
models. Inspecting the actual detector proposals and decoded crops identified
correct words below the original 0.50 cutoff. On the stretched input, Lift and
88 scored 0.34 and 0.45, the trailing 4 scored 0.43, and both LOOP 99 words
scored about 0.44. Aspect-preserving padding changed rankings in both directions;
autocontrast produced a merged crop on LOOP 99. A single 0.30 cutoff retained
the useful original crops without changing geometry or invoking the detector
again. Scores are detector outputs. Lowering the threshold may admit extra
regions on cluttered photos. In a negative-control check, ten parallel dark
bars on a light background changed from A2 no_text to A3 “ietiate”. A seeded
grayscale noise image returned no_text. The positive-sign benchmark excludes
these controls. Developer C should keep the scan preview available for review.

The fresh A3 corpus has 12 distinct phrases and uses the same rendering
conditions and two-pass methodology as A2. The frozen A2 and final A3 engines
ran on identical A3 images on the i5-6200U. Each row contains 24 timed scans
after warm-up; all finished without runtime errors.

| Engine / corpus | Exact | CER | Median total | p95 total |
|---|---:|---:|---:|---:|
| Historical A2 / A2 | 16/24 | 22.22% | 213.13 ms | 247.80 ms |
| A3 replay / A2 | 22/24 | 1.85% | 217.44 ms | 254.60 ms |
| A2 / fresh A3 | 20/24 | 6.60% | 216.05 ms | 272.82 ms |
| A3 / fresh A3 | 24/24 | 0% | 216.66 ms | 257.65 ms |

On the fresh corpus A3 recovered the trailing digit in CAR PARK 2 and the
first word in MILL ROAD. On the historical replay BUS STOP 9 became
“bus stopg” on both passes. These synthetic signs share the bundled font;
novel camera images and the Windows executable need separate validation.
Use the Omen procedure above and record the tested Git SHA beside its output.
[Fresh before](benchmark-a3-before-linux.json) · [Fresh after](benchmark-a3-linux.json).

## Model redistribution handoff

The detector and recognizer each declare the OMZ root LICENSE in their own
model metadata. Verified upstream revision 32fec02fc17604536d0b3081b0d36db8d7981725
has identical Apache-2.0 texts at LICENSE and models/intel/LICENSE. Its tree
contains no separate NOTICE for these two models. [Detector declaration](https://github.com/openvinotoolkit/open_model_zoo/blob/32fec02fc17604536d0b3081b0d36db8d7981725/models/intel/horizontal-text-detection-0001/model.yml)
and [recognizer declaration](https://github.com/openvinotoolkit/open_model_zoo/blob/32fec02fc17604536d0b3081b0d36db8d7981725/models/intel/text-recognition-0014/model.yml).

When bundling these IRs, give recipients the [upstream license](licenses/Open-Model-Zoo-LICENSE.txt),
retain relevant source copyright, patent, trademark and attribution notices,
mark modified files prominently, and reproduce applicable upstream NOTICE
attributions if supplied. Include the manifest and provenance with the model
resources. Collect the OpenVINO runtime and other dependencies' own licenses
and third-party notices from the distributions being packaged. Developer A
still needs to review the actual distribution and its notices before release.
[Apache-2.0 section 4](https://www.apache.org/licenses/LICENSE-2.0#redistribution)
