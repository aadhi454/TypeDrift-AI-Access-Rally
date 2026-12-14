# TypeDrift-AI-Access-Rally
An Intel OpenVINO-powered OCR racing game for accessible information restoration.

## P0 common foundation

The entry page mounts a labeled MOCK scaffold. Developer B owns the future
Three.js game and Developer C owns platform integration. Developer A maintains
the shared contract, native package, tooling and root configuration.

### Linux setup and checks

From the repository root with NVM and uv installed, run:

```bash
source "$HOME/.nvm/nvm.sh"
nvm use
npm ci
uv venv --python 3.11.18 .venv  # initial setup only
uv pip sync --python .venv/bin/python --require-hashes ai/requirements.lock.txt
npm run typecheck
npm test
npm run check:contract
npm run build
PYTHONPATH=ai/src .venv/bin/python -m unittest discover -s ai/tests
.venv/bin/python -m unittest discover -s scripts
```

Use npm run dev for the mock page. Vite writes a relative-path build to dist/.
From the root, run `.venv/bin/python scripts/check_ownership.py B BASE_SHA`
with your role and the merge-base SHA. It checks the net diff plus untracked
files. CODEOWNERS guides review routing once real team handles are supplied.

See [shared contract](shared/CONTRACT.md) for OCR, normalization and future
loopback endpoints, and [game interfaces](shared/types.ts) for integration.
Linux CI checks the foundation. Final native inference, executable packaging,
recording and demonstration require the Intel Windows 11 Pro target.

The Python source lives in ai/src/accessrally_ocr/. Edit dependencies in
ai/pyproject.toml, resolve with uv lock, and export ai/requirements.lock.txt
from ai/uv.lock. CI checks the export and installs its hashed requirements.
The optional A1 candidate is recorded separately in ai/requirements-a1.txt.

The PR ownership workflow runs the trusted repository checker and compares Git
objects from the PR merge base to its event head. Configure the repository
variable OWNERSHIP_ROLES as a JSON object mapping each PR author's GitHub login
to A, B or C. An unmapped author fails the check. Enable the paths check in
branch protection after the trusted workflow and checker land.
