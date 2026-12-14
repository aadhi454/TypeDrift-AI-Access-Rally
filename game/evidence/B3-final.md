# B3 final race verification | 14 December 2026

## Environment

Windows, Intel Core i7-14650HX, Chrome 158.0.8127.109 headless at 1366 x 720. WebGL reported ANGLE D3D11 on an NVIDIA GeForce RTX 4060 Laptop GPU. Intel integrated graphics were unavailable. The earlier B3-playtest.md records the previous renderer.

The local root dependency installation was incomplete. Verification used a temporary copy under game/tmp with the unchanged lockfile, shared files, platform scaffold and Vite configuration. The remote integration branch at 5bb0f52 contains B2. The separately integrated C1 workspace and server suite were unavailable.

## Gameplay and reproduction

Run the Vite dev server and open /game/dev.html. Load the first checkpoint, start the race, enter one wrong character, press Escape and resume. Type the three visible source notices, choose BOLD for the junction, then confirm the empty OCR checkpoint. Session diagnostics below the game exposes the final summary and recorder data.

Automated keyboard input with 105 ms key delay completed this sequence. There were 91 accepted characters from 92 attempts, six nitro boosts, one perfect drift, 25 bonus points and a first-place finish. The third notice required correcting the raw OCR. The final scene showed the powered city. Separate gameplay screenshots covered the initial race, nitro, drift, restored street and results. Local PNG captures stay outside version control per repository instructions.

The /game/dev.html?accessible harness enables high contrast, 150% text and reduced motion together. Inspected both standard and accessible layouts at 1366 x 720 and 390 x 844. The narrow layout stacks controls vertically and needs scrolling. At 390 px, accessible document width matched viewport width.

## Timings

A full run without screenshots recorded 11,999 ms active time and 1,552 frames. The average animation frame interval was 7.689 ms (130.05 FPS). The maximum interval was 687.9 ms. The average CPU time inside the scene frame was 0.526 ms with a maximum of 2.0 ms. Across 92 inputs the average synchronous UI handler time was 0.632 ms with a maximum of 1.6 ms.

A follow-up run with browser frame and long-task observers recorded 1,573 frames at 135.77 FPS, with a longest active interval of 326.3 ms during the first checkpoint. Frame pacing varied. The cause of these gaps was not isolated. Movement steps are capped at 60 ms to prevent large jumps. CPU submission and synchronous input measurements do not measure GPU completion or display latency.

## Checks

- TypeScript typecheck passed. Vitest passed 73 tests including two new presentation tests. The separate contract command passed 48 tests included in that total.
- Production build passed with a 659.97 kB minified chunk warning.
- Python script suite passed 7 tests. Local Python 3.12 AI discovery reported 1 failure and 3 errors across 14 tests, including missing jsonschema and OpenVINO initialization problems. GitHub Foundation runs the pinned environment separately.
- No production dependencies or shared interfaces changed.
