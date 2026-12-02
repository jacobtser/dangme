# AGENTS.md — Dangme platform (read first, every session)

Shared contract for every AI agent (Claude Code, Codex, Cursor, Aider…). **Keep §1 "Current state"
true**: any agent that changes the setup, makes a decision, or finishes a task updates §1 and the
change log (§8) in the same change. Stale context here is a bug.

## 1. Current state — last updated 2026-11-29

**Phase:** new-stack **staging is deployed** (FastAPI on Render + Next.js on Vercel + Neon
staging branch). Production is not created. Clerk foundation merged (PR #39); R2, Doppler, Google
Sheets still need PO credentials/inputs. The PO can also use the **whole system on localhost** (§4a).
**State 2026-11-27:** `main` includes PRs #39-#44/#46/#48/#50 merged (PO-approved). Staging 6/6 PASS and has `/translations` (auth, per-user history/audit, CT2 int8) + corrections endpoints; staging migrations applied through `c3d4e5f6a7b8`. Legacy on Neon `legacy` branch; `/health` reports `neural_model: ct2`.
**State 2026-11-29:** PR #56 (`feat/legacy-v2-ct2-models`) is **merged and deployed live** (`c863eb5` merge; legacy release at `07e14a5`, PO-approved): opt-in V2 CT2 int8 models for the legacy translator, with the default path unchanged. Both `v2-en2dag` and `v2-dag2en` are selectable per direction; only one is resident at a time. Native-speaker sign-off is recorded (80/80 rows: "all are good"); all checks were green and stale CodeRabbit reviews were dismissed before merge. Vercel production is Ready and Render deploy `dep-dc5oboui0phs73egret0` is live; `verify.ps1` 6/6 PASS and `/api/translate/models` returns all three model IDs. Stale PR #47 remains open with changes requested and must not be reused or merged.
**State 2026-11-29 (later):** PR #61 (`fix/default-long-text-chunking`, squash `2d642a2`) and PR #60 (`ui/professional-copy`, squash `38fc126`) are **merged and deployed live** in the combined release `38fc126` (PO-approved). The legacy client reuses its 110-char sentence-safe chunker for Default as well as V2, so long passages no longer send one oversized CT2 request to the 512 MiB Render backend; V2 payloads are unchanged. The copy cleanup is live on the home, terms and other visible bot11-web screens. Vercel `dangme-kanelo` production is READY at `38fc126`; Render deploy `dep-dc6b2e0u01pc73bq5ub0` is live at the same commit. Post-deploy `verify.ps1` is 6/6 PASS, `/health` reports `v2_models`, `/api/translate/models` returns all three IDs, the deployed JS bundle contains the Default chunk path, the owner's long Default passage retry returned no 502, and live home/terms copy checks pass. PR #47 remains stale and must not be merged.
**State 2026-11-30 (later):** PR #70 (quality pass) **merged and deployed live** (squash `98966c5`, PO-approved "merge PR 70 and deploy"): every orature story uses the app-wide player (no native download menu, keeps playing across modules), comments on `/app/orature/comments?story=<id>`, full-screen study picture viewer, numbered list markers removed, games read `bot3tts/data/game_lexicon.json` (1,511 short words checked both ways by the V2 models), dictionary-alternatives bug fixed, admin `/app/review` (paged, status filter) + `POST /api/translate/feedback/<id>/review`, on-device translation cache. `production` fast-forwarded; Vercel `dangme-kanelo` production success; Render `dep-dc6m5d68bjmc738eut1g` live; `verify.ps1` 6/6 PASS. **Purchase plan for speed: `platform-ops/PURCHASE_PLAN.md`** (nothing bought yet).
**State 2026-11-30 (redesign, branch `feat/redesign-foundation`):** full UI/UX redesign of the live learner app following the project-erm control-kit rules (frontend-design skill + UI_CONTEXT): lagoon-green on salt-white palette, Andika UI type with Dangme kept in Times New Roman, flat surfaces, no all-caps eyebrows, no scroll animation, no decorative emoji or gradients. Per item: phone/QR page local-only (404 in production); home "today" panel links each holiday to `/calendar?date=`; Ideas rebuilt with a real backend (`ideas`, `idea_votes`, `idea_comments` tables via `db.create_all`); uploads stored in `study_material_files` and served through an access-checked `/api/materials/<id>/file`; Speech WAV download removed; Time and seasons reveals option meanings after answering; games get 919 V2-checked short sentences; translator alternatives include reverse-dictionary forms; tutorial rewritten; About carries MT560 + 134 picture credits; `/health` reports `look_tell` (key present yes/no).
**State 2026-12-02 (syllabus + iOS keyboard):** PR #77 merged (`703d470`) added Study Syllabus tab with class-by-class modules (B1–B6, JHS 1–3, SHS 1–3, WAEC, tertiary) and external source links/licence notes; no PDFs committed. PR #78 merged (`8f072e7`) restored iOS IPA in `public/download` and updated `/tutorial#keyboard`. Follow-up fix restored iOS download/install section on `/download` page (missed in PR #78); Vercel production promoted via `origin/production` fast-forward.
**Next:** PO confirms Clerk two-account browser isolation on staging and Gmail register->email->sign-in on legacy; confirm Sentry event visibility in dashboard; then port legacy features one by one.

| Area | Status |
|---|---|
| `apps/api` FastAPI + SQLAlchemy 2 + Alembic + Celery | ✅ local + **staging** https://dangme-api-staging.onrender.com (Render `dangme-api-staging`, `srv-dc332te7bikc73btigc0`, free, Docker `apps/api/Dockerfile`); `/health`, `/health/db` (pgvector true), idempotent `/jobs/ping` verified live |
| `apps/web` Next.js 16 + next-intl (en, ada) + TanStack Query + Zod | ✅ local + **staging** Vercel project `dangme-web` (`prj_gKUc6UYgbQVuOiXDp4WYdxWPfout`, root `apps/web`); shows "Online (staging, v0.1.0)"; default local port **3200** |
| `packages/api-client` typed client generated from OpenAPI | ✅ |
| Database: Neon project `calm-king-65599689`. Dev `br-misty-wildflower-b7hvhszp` hosts `dangme` (local). Staging `br-winter-art-b7c7i0w2` hosts `dangme_staging` (`alembic_version=f594e6a86c97`, users/jobs.owner_id). Legacy `dangme_legacy` is on `br-royal-smoke-b7yzijdh` (repointed from `main`, PO-approved 2026-11-27). | ✅ pgvector on |
| CI `.github/workflows/ci.yml` (legacy Flask + bot11-web build, plus api, web, E2E, commitlint) | PR #16 squash-merged to `main` (`cf64310`); `main` CI, CodeQL, Secret scan green |
| Redis / real Celery worker | ✅ Render Key Value **`dangme-redis-dev`** (`red-dc30ufl6e07s738eukg0`, free, virginia). External access is IP-allow-listed to this laptop's public IP (129.122.56.193) — if the IP changes, update the allow-list in Render. `REDIS_URL` (rediss://) lives in `apps/api/.env`. Worker: `celery … worker --pool=solo` (Windows) |
| **Real-user deploy — LIVE 2026-11-24; V2 chooser live 2026-11-29** | Learner app **https://dangme-kanelo.vercel.app** (Vercel `dangme-kanelo` / `prj_bzpCDHsJzi0D3PDqtfksZajfq1iE`, prod branch `production`, `main` pushes previews only). Backend **https://dangme-legacy-api.onrender.com** (Render `srv-dc31v1rl550s73cina4g`, auto-deploy off). Legacy release `38fc126` live on both layers (Render `dep-dc6b2e0u01pc73bq5ub0`); `/health` reports `v2_models`. DB: Neon `legacy` branch `br-royal-smoke-b7yzijdh`, database `dangme_legacy`, role `dangme_app` (repointed from Neon `main` with PO maintenance-window approval 2026-11-27; Render redeployed live). Gmail API env vars configured; PO confirmation of register->email->sign-in receipt still pending. |
| New-stack staging deploy | ✅ API + web live 2026-11-25. Staging Neon branch `br-winter-art-b7c7i0w2` repointed; `alembic_version=f594e6a86c97`, `users`/`jobs.owner_id` present. PR #39 Clerk foundation merged (`f7f0aca`), staging redeployed, verify 6/6 PASS. **Missing:** PO browser confirmation of two-account isolation, Sentry dashboard visibility, Gmail end-to-end receipt, R2, Doppler, paid Celery worker, production env. |
| CI / review / security | ✅ PR #16 squash-merged to `main` (`cf64310`); `api`, `web`, `e2e`, `commits`, legacy `backend`/`frontend`, CodeQL (v4 SARIF artifact), Secret scan green. `dependabot.yml` (new stack only; `bot3tts/` excluded 2026-11-25), `.coderabbit.yaml`, PR template, commitlint, `SECURITY.md` in place. ❌ branch protection, GitHub secret scanning/push protection, CodeRabbit app install need GitHub admin. Legacy Android APK workflow disabled manually 2026-11-25 (pre-existing failures) |
| `bot3tts/` legacy Flask app + `bot11-web` SPA | fully working locally via `scripts/dev-all.ps1`; opt-in V2 CT2 int8 models from **merged PR #56** are **live** (default path unchanged except for client-side long-text chunking from PR #61; one V2 model resident at a time). Local-only, gitignored runtime files: `.venv` (Py 3.12), `.env`, SQLite `instance/site.db`, `MODEL TRAINER.json` (copy of tracked `data/MODEL_TRAINER.json`; rules load 12,930 pairs), `checkpoints/best/` (en2dag MarianMT from the translator project, trained 2026-11-06; swapped in 2026-11-24, previous model at `checkpoints/best_backup_20261124`; both en2dag only). Features not yet ported |
| Sign-in (legacy) | ✅ Legacy app sign-in/register/confirm flow (Gmail API wired; PO receipt confirmation pending). |
| Sign-in (new stack) | ✅ Clerk foundation merged (PR #39): web ClerkProvider/proxy/BFF token forwarding, FastAPI JWT verification, users + job owner scoping. PO browser two-account confirmation still pending. |
| Translation corrections | **PR #43 merged** (`a12e7db`, PO-approved): moderated translation corrections API in `apps/api`. Staging deploy/migration/`CORRECTION_APPROVERS` still pending. `bot3tts/` untouched. |

Verified end to end (2026-11-24 local; 2026-11-25 staging): browser → Next BFF → FastAPI → Celery
task → Neon → `succeeded`; same `Idempotency-Key` returns the same job. Staging API also passes
`/health/db` with pgvector.

## 2. PO decisions in force (2026-11-24)
| Decision | Value |
|---|---|
| Working mode | **Agent builds and runs commands itself** (replaces the BRIEF's "PO runs every command" gate loop). Still: confirm before destructive or outward-facing actions (deploys, prod DB, pushes). |
| Backend migration | **Strangler**: new stack in `apps/`, `bot3tts/` frozen and kept running until parity, then retired. Do not modify `bot3tts/`. |
| Language | Target **Dangme (ISO 639-3 `ada`)**, Latin script. UI locales **`en` + `ada`**. Never invent Dangme text — `messages/ada.json` gets only PO-approved strings; missing keys fall back to English. |
| Users | **Multi-user product** (PO, 2026-11-25): more than one person will use it. Accounts, sign-up/sign-in, and per-user data isolation are foundation requirements — never assume a single shared user or shared data. |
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
| Legacy Flask (original UI + backend) | http://localhost:10000 | bound to 127.0.0.1 via `scripts/run_legacy_flask.py`; bot11-web proxies `/api`, `/auth`, `/tts`, `/orature`, `/confirm-email` here |
| Celery worker | (window "dangme worker") | consumes jobs from Redis |
| Mail catcher | (window "dangme mail") | SMTP 127.0.0.1:1025; prints confirmation/reset links; saves to `.dev-mail/` |

Legacy gotchas (fixed by tooling outside `bot3tts/` — keep these fixes):
- **transformers must stay 4.x** in `bot3tts/.venv` (`scripts/legacy-constraints.txt`). With 5.x the checkpoint's shared embedding is not tied → embeddings/lm_head load RANDOM → garbage translations.
- `scripts/run_legacy_flask.py` must be the entry point (not `app.py`): binds 127.0.0.1, sets cwd for `MODEL TRAINER.json`, UTF-8 console (Dangme chars crash cp1252 print), imports transformers on the main thread, and hands routes' loaded model to `TranslationService` so the first `/api/translate` isn't >30 s (SPA proxy timeout → 500).
- Legacy `.env` mail settings point at the catcher (`MAIL_SERVER=127.0.0.1`, `MAIL_PORT=1025`, `MAIL_USE_TLS=false`, `PUBLIC_APP_URL=http://localhost:3100`). For real email, set SMTP credentials (or Resend) instead.
- Recreate the legacy env: `uv venv bot3tts/.venv --python 3.12` then `uv pip install --python bot3tts/.venv -r bot3tts/requirements.txt -c scripts/legacy-constraints.txt --extra-index-url https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match`.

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
| PO secrets → staging | `powershell -ExecutionPolicy Bypass -File scripts\handoff\check.ps1`, then `apply-gmail.ps1` / `apply-clerk.ps1` / `apply-sentry.ps1` in `scripts\handoff\` (dry run by default; add `-Apply` to write; see `scripts\handoff\README.md`) |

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
- Data, model and image licences are in `platform-ops/DATA_AND_MODEL_NOTICES.md`: keep the corpus and model repos private and never ship the corpus in a public artifact.

## 6. Git
- `main` stays releasable. Short-lived branches, Conventional Commits, squash merge.
- Remote: `https://github.com/jacobtser/dangme`. Commit/push only when the PO asks.

## 7. Open items / known gaps
- **Render repo access** ✅ resolved 2026-11-25: Render lost GitHub access to the private repo (staging build of `18e242d` failed at `git clone`); PO re-granted the Render GitHub App access to `jacobtser/dangme`. If builds fail at clone again, check https://github.com/settings/installations → Render.
- **Clerk keys** (multi-user auth is required; nothing on the new stack is authenticated yet).
- **R2 credentials**, **Doppler token**, **Google Sheets** — not configured. Clerk/Sentry/Gmail env vars applied to staging/legacy targets.
- **GitHub admin**: PR/branch protection, secret scanning, CodeRabbit install (agent has push only).
- **Render paid worker**: background workers require a paid plan; staging runs Celery eagerly.
- **Staging DB** now on dedicated Neon branch `br-winter-art-b7c7i0w2` (repointed 2026-11-27).
- **Legacy DB** `dangme_legacy` repointed to Neon `legacy` branch `br-royal-smoke-b7yzijdh` and redeployed (PO-approved 2026-11-27).
- **Legacy web deploy gate** ✅ resolved 2026-11-25: Vercel `dangme-kanelo` production branch is `production`, so `main` pushes are previews only. `dangme-legacy-api` auto-deploy is off; release steps in `platform-ops/PRODUCTION_RUNBOOK.md`.
- **Handoff toolkit** in `scripts/handoff/`; Clerk/Gmail/Neon/Sentry readiness READY per `check.ps1` (R2/Doppler/Google SA still missing). No value is ever printed.
- **Dependabot** scoped to the new stack 2026-11-25; `bot3tts/` ecosystems removed and its 8 open PRs closed. Legacy Android APK workflow disabled manually.
- Real outbound email: Gmail API env vars configured on legacy Render; PO register->email->sign-in receipt confirmation still pending.
- PO to review translation quality (agent must not judge Dangme correctness). Local test accounts `tester*` exist in legacy SQLite.
- Still open in `platform-ops/OWNER_INPUTS.md`: commercial/non-commercial, budget, region, Sheets, team/owners.
- `CORRECTION_APPROVERS` must be set (comma-separated Clerk user ids or emails) before anyone can approve corrections; empty = deny by default. No web UI in this PR (API only).
- **Speed / paid services:** follow `platform-ops/PURCHASE_PLAN.md` (Step 0 free keep-warm ping; Step 1 Render Starter ~$7/mo; Step 2 Standard ~$25/mo). Study-material uploads live on Render's non-permanent disk until R2 is set up.
- Port legacy features from `bot3tts/` (translation, TTS, games, orature) one by one.

## 8. Change log (newest first — append one line per change)
- 2026-12-02 — Refined Study > Syllabus UI to module-based layout for mobile/professional clarity: level chips + class module cards (B1–B6, JHS 1–3, SHS 1–3, WAEC, tertiary modules) in order; selecting a module opens a full detail panel with visible sections (no nested dropdowns). Resources remain as external-link cards with licence/source notes. `tsc --noEmit` and `next build --no-lint` passed.
- 2026-12-02 — Expanded Study > Syllabus with detailed class-by-class/level guides extracted from `C:\Users\david\Dangme_Syllabus\08_Reports\LEVEL_BY_LEVEL_GUIDE.md` (local source). Added `lib/syllabusDetails.json` and richer `SyllabusSection` rendering: collapsible per-class guides (B1–B6, JHS 1–3, SHS 1–3, WAEC, tertiary overview/years 1–4/research) covering snapshot, what is covered, understanding, can-do, assessment, materials/localisation, and progression checks; plus external resource links with licence/source notes. No PDFs committed; external links only; copyright caution preserved. `tsc --noEmit` EXIT:0. Not deployed/pushed.
- 2026-12-02 — Added a Syllabus tab to the legacy Study module in `bot3tts/bot11-web` on `fix/concrete-nouns-only` (redesign worktree), per owner request despite the `bot3tts/` frozen rule. New `lib/syllabusData.ts` catalogs Dangme/Ghanaian Language curriculum resources (B1–B6, B7–B9, SHS 1–3, WAEC, UEW tertiary, reference library) with external source links, licence/source notes, and derived-extract labels; no PDFs/files committed or copied. Study page now includes a Syllabus section with level filters, search, and external "Open source" links. `npx tsc --noEmit -p bot3tts/bot11-web/tsconfig.json` passed (EXIT:0). Not deployed/pushed; pending owner local test, clarification of "other module for local use", and explicit push approval.
- 2026-11-30 — Owner asked for a full redesign per the control kit and each of the 18 items done individually and deployed. Branch `feat/redesign-foundation`: design system, navigation, home/calendar, Ideas backend+UI, uploads in DB with access checks, tutorial, Look & Tell, sentences, translator, About credits, emoji/label clean-up. Local browser QA at 375-390 px light/dark; pytest 66 passed; `next build` clean.
- 2026-11-30 — PO said "merge PR 70 and deploy". Fixed CodeRabbit findings (b0ab4ed), squash-merged as `98966c5`, fast-forwarded `production`, Render `dep-dc6m5d68bjmc738eut1g` live, Vercel production success, `verify.ps1` 6/6 PASS, new routes return 200. gitleaks flagged a localStorage constant name in the PR branch (false positive, renamed); `main` scan passed after the merged branch was deleted.
- 2026-11-30 — Quality pass on the 18-item batch (PR #70): persistent orature audio on every story, comments page, full-screen picture viewer, no numbered markers, V2-checked game word list (`scripts/build_game_lexicon.py`), dictionary-variants fix + `/api/translate/feedback/<id>/review` + `/app/review`, translation cache, `platform-ops/PURCHASE_PLAN.md`.
- 2026-11-29 — Owner said "merge all and let me test the system". Merged the remaining approved PRs: **PR #60** (`ui/professional-copy`) squash-merged as `38fc126`; stale PR #47 left untouched. `production` fast-forwarded to `38fc126`, which includes PR #61. Vercel `dangme-kanelo` production READY at `38fc126`; Render legacy deploy `dep-dc6b2e0u01pc73bq5ub0` live at the same commit. Post-deploy `verify.ps1` 6/6 PASS; `/health` healthy with `v2_models`; `/api/translate/models` returns `default`, `v2-en2dag`, `v2-dag2en`; live home copy shows "Free for learners and classrooms" with the old invented stats gone; live terms shows the tightened contact/AI wording. No server, API, model, routing, database, or corpus change.
- 2026-11-29 — PO explicitly approved deploy. Legacy release `07e14a5` (PR #56 + PR #58 app-name spelling fix) pushed to the `production` branch and deployed: Vercel `dangme-kanelo` production Ready, Render `dep-dc5oboui0phs73egret0` live. `verify.ps1` 6/6 PASS; live `/api/translate/models` returns `default`, `v2-en2dag`, `v2-dag2en`; `/health` reports `v2_models`. No DB migration or model-weight publication.
- 2026-11-29 — PO said "merge"; PR #56 squash-merged to `main` as `c863eb5` after all 15 checks passed and stale CodeRabbit reviews were dismissed. Opt-in V2 CT2 int8 `v2-en2dag`/`v2-dag2en` chooser joined `main` with the default path unchanged.
- 2026-11-29 — PR #60 (`ui/professional-copy`, copy-only) was initially held, then approved and deployed in the combined `38fc126` release; see the entry above. Owner approved **merge + deploy** for PR #61 (`fix/default-long-text-chunking`): squash-merged to `main` as `2d642a2`, `production` fast-forwarded, Vercel `dangme-kanelo` production READY at that commit, Render legacy deploy `dep-dc6a9qvf3r2c739egb3g` live at the same commit. Default now uses the existing 110-char sentence-safe chunker; V2 payloads unchanged. All 12 PR checks passed with CodeRabbit approval. Post-deploy `verify.ps1` 6/6 PASS, `/health` healthy with `v2_models`, `/api/translate/models` returns all three IDs, deployed JS bundle contains the Default chunk path, and the owner's long Default passage retry returned no 502. No server, API, model, routing, database, or corpus change.
- 2026-11-29 — Native speaker signed off all 80 CT2 int8 review rows ("all are good"); owner confirmed both V2 models stay available. Fixed the 2 remaining CodeRabbit comments on PR #56: result-bound review notice and paced chunk requests with 429 retry that preserves completed chunks. Checks 60 passed/2 skipped, `tsc --noEmit` and `next build --no-lint` clean.
- 2026-11-28 — Opened PR #56 (`feat/legacy-v2-ct2-models`, **unmerged**): opt-in V2 CT2 int8 model picker for the legacy translator (`v2-en2dag`, `v2-dag2en`), server-supplied copy, client-side sentence splitting, 413 for oversized V2 requests, one model resident at a time, V2 outputs marked `needs_review`. Default path and live model unchanged; tests 58 passed/2 skipped, `tsc --noEmit` and `next build --no-lint` clean. Native-speaker review and explicit PO approval still pending.
- 2026-11-28 — Addressed all 8 CodeRabbit comments on PR #56: lock-scoped V2 inference, noun-guard callback with sticky failure, voice model capture/disable, result-level review notice, decimal/abbreviation-safe splitting, 110-char token-safe chunks, server-derived multi-chunk metadata, and a scoped frozen-`bot3tts` exception request in the PR body. Checks: 60 pytest passed/2 skipped, `tsc --noEmit` and `next build --no-lint` clean. Still unmerged; no live change.
- 2026-11-27 — PR #50 merged (PO-approved): new-stack English→Dangme translation (`POST/GET /translations`, auth, per-user history, audit), CT2 int8 asset, migration `c3d4e5f6a7b8`, web `/[locale]/translate` + BFF, OpenAPI/client regen. Staging deployed and migration applied.
- 2026-11-27 — Fixed legacy neural translation on Render free (PO-approved): PR #44 HF fallback scaffold, PR #46 CT2 int8 checkpoint (`bot3tts/checkpoints/best-ct2-int8`, Git LFS) + ctranslate2 path, PR #48 MarianTokenizer fix for CT2. Legacy deployed; `/health` shows `neural_model: ct2`. HF serverless unsupported for private `jtdoku1/translator-en2dag`; HF env vars kept as fallback.
- 2026-11-27 — PR #43 merged (`a12e7db`, PO-approved): moderated translation corrections API in `apps/api`; not yet verified on staging.
- 2026-11-27 — Finished handoff with PO "approve all": merged PR #39 (`f7f0aca`) after green checks; staging redeployed and `scripts/phase9/verify.ps1` 6/6 PASS. Fixed verify job check to accept 401 as auth-enforced. Sent Sentry store verification events (200) for API/web DSNs (no PII). Repointed legacy `DATABASE_URI` to Neon `legacy` branch `br-royal-smoke-b7yzijdh` and manually redeployed legacy API (PO-approved maintenance window). Clerk live two-account browser proof not automatable here (Clerk Backend API blocked by Cloudflare 1010); isolation covered by CI test and staging 401 enforcement.
- 2026-11-27 — Takeover continued (PO approved merges/applies): merged PR #38 (handoff lib Vercel upsert fix) and PR #36 (session docs) to `main` (`08ee511`). Applied Clerk env to Render staging+Vercel web, Gmail env to Render legacy, Sentry env to staging/legacy/web; repointed Render staging DB to Neon staging branch `br-winter-art-b7c7i0w2` and fixed `alembic_version` to only `f594e6a86c97` (`users`/`jobs.owner_id` present). Opened PR #39 (Clerk foundation: web ClerkProvider/proxy/BFF token, API JWT verification, users+job owner scoping, isolation test); fixed CI (uv.lock, Clerk optional when keys absent) and force-pushed `94bec0c`. PR #39 not merged — awaiting green checks + explicit PO approval.
- 2026-11-26 — Takeover session: merged PR #35 (`e1bbca9`, handoff refresh) after 16/16 green checks; 0 open PRs. Start-of-session smoke 5/6 first run (legacy API `/health` 503 on Render free cold start; `healthy` 200 on retry); `check.ps1` all PO key files MISSING (only Vercel CLI auth) → no applier run. Moved the session out of the empty OneDrive copy.
- 2026-11-26 — Refreshed `platform-ops/SESSION_HANDOFF.md` §1/§5 for the next agent: `main` `092dd0e`, 0 open PRs, smoke 6/6, all PO keys still missing, `gh` logged in, GitHub MCP token rejected.
- 2026-11-25 — Corrected the `checkpoints/best` note (en2dag model swapped in 2026-11-24, backup kept) and linked `platform-ops/DATA_AND_MODEL_NOTICES.md` from §5. PO merged #33 (`ededf09`, notices) and #32 (`ff08eb4`).
- 2026-11-25 — PO restored Render GitHub App access; manual redeploy `dep-dc3gk8s9v7es73b3i3dg` of `dangme-api-staging` at `18e242d` is live; smoke 6/6 PASS.
- 2026-11-25 — PR #31 (handoff toolkit) squash-merged to `main` (`18e242d`), branch deleted. Live smoke 6/6 PASS. Vercel gate held (`dangme-kanelo` made a preview only; production still `61a823f`). Render staging build for `18e242d` failed: Render lost GitHub access to the private repo — recorded in §7.
- 2026-11-25 — Added `platform-ops/SESSION_HANDOFF.md`: takeover brief with the live state, verified facts, PO handoff list, and exact next actions for the next agent.
- 2026-11-25 — Added `scripts/handoff/` (check + dry-run-first Gmail/Clerk/Sentry env appliers; value-free output) so PO key files become one command. Created the empty `%USERPROFILE%\.secrets\dangme\` folder. Deleted the 11 stale remote Dependabot/merged branches; only `main`, `production` and the existing `feat/picture-nouns-from-translator` remain.
- 2026-11-25 — Gated the live learner app: created branch `production` (`61a823f`), set Vercel `dangme-kanelo` production branch to `production` so `main` pushes deploy previews only; added `platform-ops/PRODUCTION_RUNBOOK.md` (release, rollback, incident, production bring-up) and `scripts/phase9/verify.ps1` (staging + legacy smoke).
- 2026-11-25 — Scoped Dependabot to the new stack (removed `bot3tts` pip/npm ecosystems), closed its 8 frozen-legacy PRs, merged #17/#25, closed #26 (@types/node 26) and #28 (TypeScript 7, red web build), disabled the failing legacy Android APK workflow, deleted `feat/foundation` and `docs/post-merge-state`.
- 2026-11-25 — Disabled auto-deploy on `dangme-legacy-api` (live learner app) so `main` merges need a manual approved deploy; confirmed Vercel `dangme-kanelo` production deploys from `main`.
- 2026-11-25 — PR #16 squash-merged to `main` (`cf64310`); `main` CI, CodeQL, Secret scan green. Render `dangme-api-staging` + `dangme-legacy-api` retargeted to `main`; Vercel web and legacy learner app return 200.
- 2026-11-25 — Fixed `scripts/phase2/verify.ps1` to tolerate Alembic's stderr; verified staging DB revision `14c1594ceb95` + pgvector 0.8.7.
- 2026-11-25 — PR #16 CI green on `cf65898` (new + legacy jobs, CodeQL, secret scan); PR mergeable. Legacy "Build Android APK" workflow fails on `main` too — pre-existing, outside this PR.
- 2026-11-25 — Merged `origin/main` into `feat/foundation` (PR #16) preserving main's picture-game assets, root Android workflow, secret scan, and docs; CI now runs legacy `backend`/`frontend` plus new `api`/`web`/`e2e`/`commits`; CodeQL uses main's hardened v4 SARIF-artifact workflow; Dependabot covers npm/uv and the legacy pip/npm trees.
- 2026-11-25 — New-stack staging LIVE: Render `dangme-api-staging` + Vercel `dangme-web` + Neon `dangme_staging`; Dockerfile, health/job checks. Added CodeQL, Dependabot, CodeRabbit, PR template, commitlint, Playwright E2E, SECURITY.md and ops docs. Recorded multi-user as a foundation requirement. Blocked: Clerk, Sentry, R2, Doppler, GitHub admin, paid worker, Gmail OAuth.
- 2026-11-24 — Gmail API mail adapter deployed (inactive until GMAIL_* env is set).
- 2026-11-24 — Legacy app LIVE on Vercel + Render free + Neon. Found Render free blocks SMTP → confirmation email cannot be sent; awaiting PO choice.
- 2026-11-24 — Started real-user deploy of legacy app: Neon `dangme_legacy` + role `dangme_app`, production Dockerfile; waiting on PO for Render/Vercel GitHub access + Gmail app password.
- 2026-11-24 — Fixed local limitations: restored MarianMT checkpoint + rules file, pinned transformers<5 (weights were loading random), model warm-up/shared instance, Flask bound to 127.0.0.1, local mail catcher (register/confirm/sign-in verified), Render Redis + real Celery worker (verified).
- 2026-11-24 — Whole system runnable on localhost: legacy bot3tts env set up (no code changes), `scripts/dev-all.ps1`, "Full system" links panel on the new home page.
- 2026-11-24 — Foundation built: Neon dev branch + `dangme` DB, `apps/api`, `apps/web`, `packages/api-client`, CI, this file.
