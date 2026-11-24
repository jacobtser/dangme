# AGENTS.md — Dangme platform (read first, every session)

Shared contract for every AI agent (Claude Code, Codex, Cursor, Aider…). **Keep §1 "Current state"
true**: any agent that changes the setup, makes a decision, or finishes a task updates §1 and the
change log (§8) in the same change. Stale context here is a bug.

## 1. Current state — last updated 2026-11-24

**Phase:** new architecture foundation is built and verified locally. Nothing is deployed yet.
Foundation committed on branch `feat/foundation` (pushed; no PR yet).
The PO can use the **whole system on localhost**: new stack + legacy `bot3tts` side by side (§4a).
**Next:** the PO lists the improvements/features to add; agent builds them on the new stack.

| Area | Status |
|---|---|
| `apps/api` FastAPI + SQLAlchemy 2 + Alembic + Celery | ✅ running locally; `/health`, `/health/db`, `/jobs/ping`, `/jobs/{id}` |
| `apps/web` Next.js 16 + next-intl (en, ada) + TanStack Query + Zod | ✅ builds; BFF route `/api/jobs/ping`; default port **3200** |
| `packages/api-client` typed client generated from OpenAPI | ✅ |
| Database: Neon project `calm-king-65599689`, branch **`dev`** (`br-misty-wildflower-b7hvhszp`), database **`dangme`**, pgvector on | ✅ migration `14c1594ceb95` (jobs, audit_log) applied |
| CI `.github/workflows/ci.yml` (api + web jobs) | written, not yet run on GitHub |
| Redis / real Celery worker | ❌ not provisioned; local runs tasks eagerly in-process |
| Deploy (Vercel web, Render API/worker), Sentry DSN, Clerk, R2, Doppler | ❌ not started |
| `bot3tts/` legacy Flask app + `bot11-web` SPA | code untouched; runnable locally via `scripts/dev-all.ps1` (Python 3.12 `.venv`, local `.env`, SQLite `instance/site.db` — all gitignored). Features not yet ported. Trained NMT checkpoint `models_professional/best_translator.pt` is **missing** on this laptop → neural translation limited until restored |
| Sign-in | only in the legacy app (Flask-Login; register an account at the learner app). New stack has no auth yet (Clerk planned) |

Verified end to end (2026-11-24): browser → Next BFF → FastAPI → Celery task → Neon → `succeeded`;
same `Idempotency-Key` returns the same job.

## 2. PO decisions in force (2026-11-24)
| Decision | Value |
|---|---|
| Working mode | **Agent builds and runs commands itself** (replaces the BRIEF's "PO runs every command" gate loop). Still: confirm before destructive or outward-facing actions (deploys, prod DB, pushes). |
| Backend migration | **Strangler**: new stack in `apps/`, `bot3tts/` frozen and kept running until parity, then retired. Do not modify `bot3tts/`. |
| Language | Target **Dangme (ISO 639-3 `ada`)**, Latin script. UI locales **`en` + `ada`**. Never invent Dangme text — `messages/ada.json` gets only PO-approved strings; missing keys fall back to English. |
| Local DB | Neon `dev` branch (no Docker on this laptop). **Never** point local or tests at Neon `main` — it is the Vercel production branch and holds another app's tables (`orders`, `submissions`, `knowledge_*`). |
| First pass scope | Foundation only; features come from the PO's list. |

## 3. Layout
```
apps/api/        FastAPI service + Celery worker (Python 3.12, uv)
  app/main.py            app, routers, Sentry init
  app/core/config.py     settings from env / .env
  app/db/                Base (UUIDv7 ids, timestamptz), session
  app/models/            SQLAlchemy models (import every model in __init__.py)
  app/api/routes/        HTTP routes (set operation_id on every route — it names the TS client call)
  app/worker/            Celery app + tasks
  alembic/versions/      migrations (forward-only, reviewed)
  scripts/export_openapi.py
apps/web/        Next.js 16 app (pnpm)
  src/app/[locale]/      pages (root layout lives here)
  src/app/api/           BFF route handlers (browser -> these -> FastAPI)
  src/proxy.ts           next-intl locale routing (Next 16 renamed middleware.ts -> proxy.ts)
  src/i18n/              routing, request config, navigation
  src/lib/api.ts         server-only API client
  src/lib/schemas.ts     Zod boundary schemas
  messages/              en.json, ada.json, glossary.csv (key,en,target,context,status)
packages/api-client/     openapi.json (exported) + src/schema.d.ts (GENERATED) + wrapper
bot3tts/         legacy Flask app + NMT model + games — frozen, reference only
platform-ops/    original brief, stack, integration register, phase log (planning docs)
```

## 4a. Run the whole system on localhost
`powershell -ExecutionPolicy Bypass -File scripts\dev-all.ps1` opens one window per server:

| Part | URL | Notes |
|---|---|---|
| New web (hub) | http://localhost:3200 | home page links to every other part |
| New API | http://localhost:8000/docs | interactive API docs |
| Legacy learner app (bot11-web) | http://localhost:3100 | all current features; register + sign in here |
| Legacy Flask (original UI + backend) | http://localhost:10000 | bot11-web proxies `/api`, `/auth`, `/tts`, `/orature` here |

Port **3000 is reserved** for another app on this laptop (kept alive by the "Bless Books Phone Tunnel" scheduled task). PO said leave it.
Legacy SPA rebuild: `cd bot3tts/bot11-web && npx next build --no-lint` (lint is skipped because the repo-root ESLint 9 / react-hooks v6 rules flag legacy code; do not fix by editing bot3tts).

## 4. Commands (run from repo root unless noted)
| Task | Command |
|---|---|
| Install JS deps | `pnpm install` (pnpm 12 via corepack; shim in `~/.local/bin`) |
| Install Python deps | `cd apps/api && uv sync` |
| Run API | `cd apps/api && uv run uvicorn app.main:app --reload --port 8000` |
| Run web | `pnpm dev:web` → http://localhost:3200 (port 3000 is used by another local app) |
| New migration | `cd apps/api && uv run alembic revision --autogenerate -m "<msg>"` then review the file |
| Apply migrations | `cd apps/api && uv run alembic upgrade head` |
| After any API change | `cd apps/api && uv run python -m scripts.export_openapi` then `pnpm api:client` (CI fails if these drift) |
| API checks | `cd apps/api && uv run ruff check . && uv run ruff format --check . && uv run mypy app && uv run pytest -q` |
| Web checks | `pnpm --filter @dangme/web lint && pnpm -r typecheck && pnpm --filter @dangme/web test && pnpm --filter @dangme/web build` |

Env files: `apps/api/.env` and `apps/web/.env.local` (gitignored; templates in `.env.example`).
Next.js 16 has breaking changes — read `apps/web/node_modules/next/dist/docs/` before writing web code.

## 5. Architecture rules (from platform-ops/BRIEF.md — enforce)
- Next.js = web client + BFF. FastAPI = system of record for business logic and AI.
- Browser never touches the DB, FastAPI directly, or Google Sheets. Browser → Next route handler / Server Component → FastAPI.
- OpenAPI is the contract; the TS client is generated, never hand-written.
- Zod at the browser boundary, Pydantic inside the API.
- Long work (TTS, translation, ingestion, exports, sheet sync) runs as Celery tasks with a `jobs` row, never inline in a request.
- Every external integration: idempotency key + retry policy (`RETRY_POLICY`) + `audit_log` row.
- One schema source: SQLAlchemy models + Alembic. snake_case, UUIDv7 ids, timestamptz. Embeddings store model + version.
- Files go to R2 via signed URLs (not proxied through the API).
- No PII or secrets in logs, code, or commits.
- Approved stack is in `platform-ops/STACK.md`; don't add or swap tools without PO approval.

## 6. Git
- `main` stays releasable. Short-lived branches, Conventional Commits, squash merge.
- Remote: `https://github.com/jacobtser/dangme`. Commit/push only when the PO asks.

## 7. Open items / known gaps
- Provision Redis (Upstash or Render) and run a real worker: `uv run celery -A app.worker.celery_app worker`.
- Deploy: Vercel (`apps/web`, env `API_URL`), Render (API + worker), Neon staging/prod databases.
- Sentry DSN, Clerk auth, R2, Doppler not configured.
- Still open in `platform-ops/OWNER_INPUTS.md`: commercial/non-commercial, budget, region, Sheets, team/owners.
- Port legacy features from `bot3tts/` (translation, TTS, games, orature) one by one.

## 8. Change log (newest first — append one line per change)
- 2026-11-24 — Whole system runnable on localhost: legacy bot3tts env set up (no code changes), `scripts/dev-all.ps1`, "Full system" links panel on the new home page.
- 2026-11-24 — Foundation built: Neon dev branch + `dangme` DB, `apps/api`, `apps/web`, `packages/api-client`, CI, this file.
