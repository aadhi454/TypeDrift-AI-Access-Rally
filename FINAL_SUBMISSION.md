# TypeDrift AI · Access Rally

Access Rally turns reading short city signs into a typing race. Players compare a sign with its transcription, correct what they can verify and restore three city checkpoints. Reality Scan extends that review process to a local image and exports reviewed UTF-8 text. The race is silent and includes text scaling, high contrast, reduced motion, keyboard controls and untimed practice.

## Play and download

- [Public playable game](https://prajwal-6364.github.io/typedrift-access-rally/) — browser practice uses preverified text. The dev mock is a separate test harness.
- [Windows ZIP with instructions and notices](https://drive.google.com/file/d/1g7TFPHmg8rpDBPPxn76BnHOIzl94HeN0/view) · [Standalone executable](https://drive.google.com/file/d/17nKN9Fm_TXB4u2vsHKEj-QT72YGtrWoH/view)
- [Gameplay demonstration, 55.080 seconds](https://drive.google.com/file/d/1DrmqDXbgzKK5VvnN16qKGUI2bqJJ47VU/view) · [Release evidence and checksum manifest](https://drive.google.com/drive/folders/1j3jztxk4j0bfHzae1QkyNuqV2r3pnrv3)
- [Source repository](https://github.com/aadhi454/TypeDrift-AI-Access-Rally) · [Integrated release source](https://github.com/aadhi454/TypeDrift-AI-Access-Rally/commit/de918c41a2d926cb2cf4142de7ff5741af5bd300)

Choose accessibility settings, enter the rally, inspect the image and type its text. Ten clean characters charge nitro. Complete the marked drift word and choose SAFE or BOLD at the junction. Escape pauses the race. Export verified signs from the results screen. On Windows, extract the ZIP, launch TypeDrift.exe, leave its console open and use **Quit app** to stop the loopback service. Reality Scan accepts local static PNG or JPEG up to 5 MiB and 12 megapixels. Compare, edit, approve and then export the draft.

## Native inference and evidence

Python 3.11.18 and OpenVINO 2025.4.0 compile the two pinned FP16 Open Model Zoo models once for CPU. The detector finds horizontal word boxes and the recognizer uses greedy CTC decoding. Images are processed locally. The desktop UI connects to a token-protected loopback service. The frontend uses Three.js 0.180.0. [Model hashes and sources](ai/model-manifest.json) · [Runtime and packaging details](ai/README.md)

| Evidence | Exact | CER | Median pipeline | p95 pipeline |
|---|---:|---:|---:|---:|
| Linux i5-6200U, recorded A3 benchmark | 24/24 | 0% | 216.66 ms | 257.65 ms |
| Omen i7-14650HX, Developer B's Windows CPU run | 24/24 | 0% | 90.23 ms | 124.77 ms |

Each run uses two warm-ups followed by two serial passes over 12 held-out synthetic printed signs. CER divides total character edits by normalized reference characters; p95 uses nearest rank. Pipeline latency excludes model compilation. We recomputed exact matches and latency from the downloaded Windows per-scan records on Linux. Windows 11 Pro is identified in the handover; the benchmark records build 26300. This session did not run the Windows executable. Synthetic results do not establish camera-photo accuracy. [Windows benchmark](https://drive.google.com/file/d/1yRUKx6hsY_Mnl1IxD87BKRL0RyZZLzpI/view) · [Linux benchmark](ai/benchmark-a3-linux.json)

## Release verification

- Clean pinned installation, typecheck, production build and 80 Vitest tests passed, including the 48 shared contract tests. Python passed 18 AI, 2 desktop transport and 7 ownership tests. Real models executed on the Intel Linux CPU.
- A fresh public browser session finished all three curated checkpoints without a local service, with high contrast selected. Results showed 100% accuracy, two nitro boosts, one perfect drift, 15 bonus points and three restored checkpoints. Verified-text download fired.
- The Linux loopback launcher scanned the three release PNGs. Outputs were “metro gatez”, “keep left” and “river road 42”. In Reality Scan the first draft required correction. Editing cleared prior approval. Reapproving enabled download, and the saved file contained exactly “metro gate 7”.
- Public JS, CSS and emitted PNGs matched the integrated build byte-for-byte. The HTML referenced the matching bundles but differed in whitespace. Hosted web notices matched the corrected local output by lines.
- Windows build commit `14142118b390e5b6e5c7b4a32c2e5dd6c130f40f` and merge `de918c41a2d926cb2cf4142de7ff5741af5bd300` have identical Git tree `b782ebf4ef0e709ade09a05bb381cd84a2d0f9b3`. The ZIP's EXE matches the standalone 87,443,095-byte x64 executable. Static inspection confirmed all four embedded IR files match verified local files, the Intel CPU plugin is present, bundled frontend assets match, and the ZIP includes model provenance and notices.
- The original license collector stopped on Linux at the lowercase license filename in require-from-string. The platform correction matches filenames case-insensitively. Its complete output matches the ZIP and embedded EXE web notices after newline normalization. Existing artifacts require no replacement solely for this collector change. Preserve their actual build SHA.

### SHA256

Anonymous downloads matched all three entries in the handover checksum manifest. The benchmark digest below was computed independently.

| Artifact | SHA256 |
|---|---|
| TypeDrift.exe | `5612989c4e449e4f31bddc38b60bea30eab44e4eb3552d374bc443e3198cdf15` |
| TypeDrift-Windows.zip | `615a60ce8237cb5260d8cf9fee8a24c957c180c80a1f5bea36c4811a388d5ebc` |
| Gameplay.mp4 | `872f2f80184c68710f67c73f27a136fbbb4f296c810f58d116db6bd8d121af7f` |
| benchmark.json | `eba68ed8d12dbf93719e6e362dded65b21271ae467c8056eb6fd85ae250d937a` |

## Submission checklist

- [x] Public playable game, demonstration, downloadable ZIP and Windows evidence verified from Linux.
- [x] Integration source identified and Linux native inference, tests, gameplay and reviewed export verified.
- [ ] Developer C sponsors the isolated collector change through the platform ownership check. Obtain independent peer approval and merge through integration/release.
- [ ] Approve the submission document and complete the authorized promotion to main. The current role-per-author checker rejects aggregate A/B/C changes. Proposed procedure: first peer-review a maintainer-owned change to the trusted gate for same-repository integration/release → main only. Require a pinned head, a fast-forwardable base and a verifiable chain of merged, peer-approved PRs with passing ownership and CI for every change, including the collector and this document. Fail closed on missing evidence, direct commits or a changed head. Retain normal per-author enforcement elsewhere. Agree on this procedure with the owners before implementing it or opening the release PR.
- [ ] Record a clean, offline second-machine Windows check or explicitly disclose it remains pending. The unsigned executable was inspected here; independent Windows execution remains pending.
- [ ] Team confirms registered track, official problem statement, team details, distribution notices and final submission fields. The maintainer submits the official form after approval.
