# Dangme - Main Project (Self-contained)

This folder is a **self-contained copy** of the live Dangme learner app for reference, editing, and deployment packaging. It was created on 2026-12-03 from C:\dev\dangme-wt-redesign.

## What this contains (main project)

- ot3tts/ - Legacy Flask backend/API, game logic, data, models, checkpoints (CT2 int8), static assets.
- ot3tts/bot11-web/ - Next.js learner frontend (deployed to Vercel).
- deploy/legacy-api/ - Legacy API deploy config.
- scripts/ - Run/verify helpers used by the legacy app.
- docs/ - Production runbook and data/model notices.
- AGENTS.md - Repo agent contract and current state.

## Excluded from this copy (not needed / not safe to ship)

- .git/, .venv/, 
ode_modules/, .next/, __pycache__/, caches, local DB/instance files, .env secrets, .dev-mail/.

## Run locally (legacy learner app)

From this main-project/ folder:

1. **Backend (Flask)**  
   - Create venv: uv venv bot3tts/.venv --python 3.12
   - Install: uv pip install --python bot3tts/.venv -r bot3tts/requirements.txt -c scripts/legacy-constraints.txt --extra-index-url https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match
   - Run: ot3tts/.venv/Scripts/python.exe scripts/run_legacy_flask.py (or use your local dev flow)

2. **Frontend (bot11-web)**  
   - cd bot3tts/bot11-web
   - 
pm install
   - 
pm run dev (or build with 
pm run build -- --no-lint)

3. Configure env files from .env.example files (do not copy secrets into zips/shared bundles).

## Deploy (current live targets)

- Frontend: Vercel project dangme-kanelo (production branch production).
- Backend: Render dangme-legacy-api (srv-dc31v1rl550s73cina4g, auto-deploy off).
- See docs/PRODUCTION_RUNBOOK.md for release/rollback/verification.

## Notes

- This is a reference/self-contained packaging copy. The original repo/worktree remains unchanged.
- Native Dangme content in hardcoded game data should be native-speaker verified before treating as authoritative.
