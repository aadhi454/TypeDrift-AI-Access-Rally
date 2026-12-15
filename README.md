# TypeDrift AI: Access Rally

**Intel Game for Good 2026** · Type what a city sign actually says to accelerate through a futuristic city, correct an OCR draft and bring three checkpoints back online.

**[Play online](https://prajwal-6364.github.io/typedrift-access-rally/)** · **[Download the Windows game](https://drive.google.com/file/d/1g7TFPHmg8rpDBPPxn76BnHOIzl94HeN0/view)** · **[Watch gameplay · 55 seconds](https://drive.google.com/file/d/1DrmqDXbgzKK5VvnN16qKGUI2bqJJ47VU/view)**

[![Integration CI](https://github.com/aadhi454/TypeDrift-AI-Access-Rally/actions/workflows/ci.yml/badge.svg?branch=integration%2Frelease)](https://github.com/aadhi454/TypeDrift-AI-Access-Rally/actions/workflows/ci.yml)

![At the waterfront bend, the cyan car races four rivals as the player transcribes KEEP LEFT beside the OpenVINO draft.](docs/waterfront-rally.webp)

*Windows gameplay recording, 00:16. The sign, OCR draft and player's input are visible together.*

## Why restore a sign?

A photograph preserves the pixels of a sign. A screen reader or text search needs its words. OCR can help recover them, but a plausible error can change an instruction: in our release check, the model read **METRO GATE 7** as **metro gatez**. The player has the image and the final say. Each verified sign restores part of the city; the results screen lets the player take the words away as text.

**Reality Scan** applies the same idea outside the race. Open a local sign image, compare it with the unscored draft, edit and approve the transcription, then export UTF-8 text. Editing clears approval. This is a demonstration of accessible information restoration. Certified assistive use and real-world user outcomes have not been established. The intended competition track is **Track 3 — Humanity XP**, pending confirmation against the team's registration.

## Choose your edition

| | Browser practice | Native Windows |
|---|---|---|
| Getting started | Open the play link in a modern browser. | Extract the Windows ZIP into a writable folder and run **TypeDrift.exe**. |
| Where words come from | Each mission includes preverified text. Runs are noncompetitive. | OpenVINO reads each image locally on the CPU. Reality Scan accepts static PNG/JPEG up to 5 MiB and 12 megapixels. |
| Runtime | Static web assets; no local OCR service required. | Packaged models and runtime work offline. No separate Node.js, Python or model installation is needed to play. |

The unsigned x64 executable was tested by the team on an HP Omen running Windows 11 Pro with an Intel Core i7-14650HX. Minimum specifications have not been established. Verify the SHA256 before launch and follow Windows security guidance. Allow time for extraction and model initialization; keep the console open. If the browser does not open automatically, open the printed **127.0.0.1** URL in current Chrome or Edge. Use **Quit app** on the home screen to stop the service. [Standalone EXE](https://drive.google.com/file/d/17nKN9Fm_TXB4u2vsHKEj-QT72YGtrWoH/view) · [Release folder, instructions and checksums](https://drive.google.com/drive/folders/1j3jztxk4j0bfHzae1QkyNuqV2r3pnrv3)

## Drive a rally

1. Choose settings, select **Enter rally**, then **Load first checkpoint**. Inspect the source image and draft before starting.
2. Type the words you can verify. Accepted characters accelerate the car. **Backspace** revises input; **Esc** pauses while typing. A streak of ten clean characters charges nitro, released at a subsequent word completion.
3. At the waterfront bend, finish the marked word cleanly for a perfect drift (+10 bonus). At the junction, choose **SAFE** (+5) or **BOLD** (+15) before continuing. Both routes require the correct sign text.
4. Restore all three checkpoints, inspect accuracy, corrections, nitro boosts and drifts, then **Export verified text**.

Keyboard-operable controls, 100/125/150% text sizes, high contrast, reduced motion and untimed practice are available. The race is silent. Images stay local during native inference. Settings can persist; text is saved through an explicit export. Reviewed text carries the words, not the sign's visual layout.

## How the two paths work

```mermaid
flowchart TD
    Practice[Browser practice] --> Curated[Preverified mission text]
    Curated --> Race[Three.js rally and checkpoint review]
    Windows[Windows app] --> Transport[Token-protected loopback HTTP]
    Transport --> Engine[Local OpenVINO CPU engine]
    Engine --> Detector[Horizontal text detection]
    Detector --> Recognizer[Word recognition and greedy CTC decoding]
    Recognizer --> Race
    Recognizer --> Review[Reality Scan human review]
    Race --> Results[Typing speed, nitro, drift and city restoration]
    Results --> Export[Verified text export]
    Review --> Export
```

OpenVINO **2025.4.0** compiles two FP16 Open Model Zoo models once on CPU. **horizontal-text-detection-0001** locates word boxes. **text-recognition-0014** reads the grayscale crops. Greedy CTC decoding collapses repeated classes and removes blanks; a regression test covers the pinned model's digit ordering. The frontend receives words, box coordinates and measured timings. Only the Windows launcher starts the authenticated native service. The mock harness is for development. [OCR API and methodology](ai/README.md) · [Shared v1 contract](shared/CONTRACT.md)

## Measured results

| CPU and operating system | Exact recognition | Character error rate | Median pipeline | p95 pipeline |
|---|---:|---:|---:|---:|
| Intel Core i7-14650HX · Windows, team Omen run | 24/24 | 0% | 90.23 ms | 124.77 ms |
| Intel Core i5-6200U · Linux development machine | 24/24 | 0% | 216.66 ms | 257.65 ms |

Each system scanned **12 distinct held-out synthetic printed signs twice after two warm-ups**. Pipeline time excludes model compilation. Character error rate divides total character edits by normalized reference length. These are whole-system measurements. Blur, clutter, unusual fonts and camera angle can affect results; parallel bars produced a false word in a negative control. [Windows per-scan evidence](https://drive.google.com/file/d/1yRUKx6hsY_Mnl1IxD87BKRL0RyZZLzpI/view) · [Linux per-scan evidence](ai/benchmark-a3-linux.json)

**Release verification:** 80 TypeScript tests and 27 Python tests passed (107 total), including genuine CPU inference, desktop transport and ownership checks. A public browser playthrough completed three checkpoints and exported results. In native Reality Scan, correcting the metro sign cleared approval; reapproval enabled the verified download. Independent clean-machine Windows execution remains pending. [Source provenance, hashes and verification report](FINAL_SUBMISSION.md)

**Video:** The linked 55.080-second recording shows gameplay. The separate narrated competition demonstration is reported at about 3:45 and 82 MB. Its public link and final file metadata await maintainer confirmation.

## Develop and reproduce

| Path | Responsibility |
|---|---|
| `game/` | TypeScript race mechanics and Three.js city |
| `platform/` | Vite entry, curated missions, review/export UI, Python desktop launcher and Windows packaging |
| `ai/` | Python OCR package, model acquisition, locked dependencies, native tests and benchmarks |
| `shared/` | TypeScript types, v1 schema and cross-language fixtures |
| `scripts/`, `.github/` | Ownership checks and CI |

From the repository root on Linux with NVM and uv 0.13.15 installed:

```bash
source "$HOME/.nvm/nvm.sh"
nvm use                         # Node 22.24.0
npm ci
npm run typecheck
npm run check:contract
npm test
npm run build
# npm run dev starts browser practice

uv venv --python 3.11.18 .venv
uv pip sync --python .venv/bin/python --require-hashes ai/requirements.lock.txt
uv pip install --python .venv/bin/python --no-deps ./ai
.venv/bin/python ai/setup_models.py ai/models/downloads
.venv/bin/python ai/setup_models.py ai/models/downloads --verify-only
.venv/bin/python -m unittest discover -s ai/tests
.venv/bin/python -m unittest discover -s platform/desktop
.venv/bin/python -m unittest discover -s scripts
.venv/bin/python platform/deploy/licenses.py
.venv/bin/python platform/desktop/launcher.py
```

The build uses TypeScript, Three.js 0.180.0, Vite and Vitest. The native engine uses NumPy and Pillow. [Windows build and distribution](platform/deploy/README.md) · [Contribution and ownership rules](AGENTS.md)

## Contributors and acknowledgments

- **Developer A · aadhi454** — native OCR, shared contracts, benchmarks, integration and release coordination.
- **Developer B · Prajwal-6364** — race mechanics, Three.js city, Windows verification and gameplay recording. The merged platform integration also credits this account. [Platform integration](https://github.com/aadhi454/TypeDrift-AI-Access-Rally/pull/10)
- **Developer C · iagvijayakumar-ops** — designated platform owner; platform work covers the shell, curated/native providers, desktop transport, review/export and packaging. Ownership and Git authorship are recorded separately.

Thanks to Intel OpenVINO, Open Model Zoo and the Three.js contributors. The project has no team-approved project-wide license. Model-specific declarations point to Apache-2.0; Three.js uses MIT. Preserve applicable model and dependency notices with distributed builds. [Model manifest](ai/model-manifest.json) · [Model license](ai/licenses/Open-Model-Zoo-LICENSE.txt) · [Third-party notices](THIRD_PARTY_NOTICES.md)
