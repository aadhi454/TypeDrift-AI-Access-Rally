# B3 Windows playtest and performance evidence

## Target and setup

- OS: Windows 11 Pro
- CPU: Intel Core i7-14650HX
- GPU: NVIDIA GeForce RTX 4060 Laptop GPU
- Browser viewport: 1455 x 690
- Mode: local MOCK timed rally, four checkpoints

## Manual playtest

Completed the four-checkpoint race by typing only text visible in each source. The checkpoints exercised ordinary text, drift-marked text, a separate SAFE/BOLD route choice, and an empty OCR (`no_text`) checkpoint. The unknown/empty OCR checkpoint was confirmed without entering or scoring unknown text. The race finished with 91/91 verified characters, 100% accuracy, 0 errors, 1st / 5, six Nitro activations, a completed drift, a BOLD route, 25 bonus points, 1:09 active time, and city restoration.

A separate error-recovery run deliberately entered an incorrect first character. The game showed the visible “Engine stall. Error 1; recovery is brief and typing remains available” cue, reset the clean-character streak, and continued after a correct character.

A later live harness pass verified that a correctly typed first checkpoint advances to checkpoint 2, without skipping the intervening verified text.

## Active-race measurements

Measurements were read from the in-game recorder during active typing, not from a menu:

- Rendered frames: 8,030
- Mean render CPU time: 0.380 ms; maximum: 2.5 ms
- Mean frame interval: 8.619 ms; maximum: 50.168 ms
- Mean observed frame rate: 116.0 FPS
- Input events: 91
- Mean input-to-UI response: 0.401 ms; maximum: 1 ms

These are observations from this machine and run, not an FPS guarantee.

## Verification

- `npm run typecheck`: passed.
- `npm test`: 71 passed.
- `npm run check:contract`: 48 passed.
- `npm run build`: passed; Vite reports the existing 645.97 kB minified chunk warning.
- `python -m unittest discover -s scripts`: 7 passed.
- `python -m unittest discover -s ai/tests`: not clean in the host environment (missing `jsonschema`, an installed Pillow API mismatch, and an OpenVINO initialization limitation). No AI or dependency files were changed.
- Ownership check for role B against base `5bb0f527`: passed.

## Accessibility and capture status

Keyboard text entry, visible error recovery, focused race input, and the live source/OCR HUD were exercised. Reduced-motion rendering behavior is covered by the setting path in the game code, but a separate native reduced-motion user-session run was not recorded.

No usable short gameplay video was saved for this handoff. A capture attempt produced a black/invalid file and was not retained as evidence. The valid active-race measurements and manual observations above are retained, but a short native gameplay capture remains pending for the final demo.
