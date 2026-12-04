# SCALE_PLAN.md — Building for 10,000+ users

Status: **Adopted as direction by PO on 2026-11-23.** Tools used here are the ones already in
`STACK.md`; anything not in `STACK.md` is marked `proposed — pending PO approval`.
Agents: apply these rules to every phase and artifact. Where this file and `STACK.md` disagree,
`STACK.md` wins until the PO approves a change.

## 1. Target
| Item | Value |
|---|---|
| Registered users | ≥ 10,000, growing |
| Peak concurrent users (planning figure) | ~500 — `assumed — pending confirmation` (≈5% of registered) |
| Team testing | Every PR gets a Vercel preview URL, protected so only the team can open it |
| Uptime goal | No single machine (laptop, tunnel, local file) on the request path |

## 2. Today vs target
| # | Today (observed 2026-11-23) | Problem at scale | Target | Phase |
|---|---|---|---|---|
| S1 | Flask + web pages + PyTorch model in one process (`routes.py` imports `torch` at startup) | Every web worker loads the 233 MB model; slow cold starts; memory blow-up | Model in its **own always-on inference service** (Render); API calls it over HTTP; long jobs via Celery | 4, 5 |
| S2 | SQLite `site.db` | One file, one writer, lost on redeploy | Neon Postgres 16, Alembic migrations, PITR backups | 2 |
| S3 | `audio_cache/`, `english_tts_cache/`, orature audio, game images served from local disk by Flask | Disk is not shared or persistent across instances | Cloudflare R2 + CDN, signed URLs; API never proxies large files | 2, 8 |
| S4 | `flask-limiter` counts in process memory | Limits break with >1 instance | Upstash Redis for rate limits, sessions, caches | 2 |
| S5 | Backend reached through a laptop + Cloudflare quick tunnel | URL changes, laptop is a single point of failure | Render (API, workers, inference) + Vercel (web) | 8 |
| S6 | `edge-tts` / `gTTS` called live per request | Rate limits, ToS risk (STACK C9) | Generate once, store in R2, serve from CDN; move to Piper/ElevenLabs per C9 | 5 |
| S7 | Flask-Mail over SMTP | Password resets land in spam | Resend with verified sending domain | 8 |
| S8 | No error tracking | Failures found by users | Sentry on web, API, workers | 8 |
| S9 | **Done 2026-11-23:** CI, Android APK, CodeQL at root `.github/`; Dependabot + `.coderabbit.yaml` added | Still not *required* | Make checks required via branch protection (P6); add lint/E2E per `AGENTS.md §7` | 6 |
| S10 | Model versions stored via Git LFS | LFS quota grows with every checkpoint | Keep LFS for the current model; future versions in R2 with checksum + MLflow record | 5 |
| S11 | `routes.py` is 265 KB | Hard to change safely | Strangler to FastAPI (C1): move feature by feature | 4 |

## 3. Rules for every agent change
1. **Stateless services.** No request may depend on local disk or process memory. State goes to Postgres, Redis or R2.
2. **Model isolation.** Web/API code never imports `torch`/`transformers`. Only the inference service does.
3. **No slow work in requests.** TTS, translation batches, exports and imports go to Celery.
4. **Cache anything repeatable** (TTS audio, common translations) in R2/Redis, keyed by input hash + model/voice version.
5. **Schema changes only via Alembic migrations**, expand/contract, backup first.
6. **Separate environments** (local / staging / production): separate DBs, Redis, buckets, secrets. Testers never touch production data.
7. **Secrets only in Doppler** (synced to Vercel/Render/GitHub). Never in files — including `platform-ops/`.
8. **Every service ships** a `/health` endpoint, Sentry, structured logs without PII.
9. **Load test before launch** with k6 (`proposed — pending PO approval`) at the planning peak in §1; inference service is the expected bottleneck.
10. **Vercel plan:** Hobby is personal / non-commercial only. Team + 10k users ⇒ **Vercel Pro**.

## 4. Order of work (maps to `PHASES.md`)
| Step | What | Phase | Unblocked by (PO) |
|---|---|---|---|
| 1 | Approve stack + register; fill blockers in `OWNER_INPUTS.md` | 0 | P1, P2 |
| 2 | Postgres + Redis + R2 locally (Docker) and staging (Neon/Upstash/R2) | 2 | P3, P4 |
| 3 | Website on Vercel with protected previews | 3, 8 | P3, P5 |
| 4 | Inference service split out of Flask; deploy to Render | 4, 5 | P3 |
| 5 | Move disk caches/media to R2; Redis rate limits | 4 | — |
| 6 | CI at repo root, branch protection, scanning | 6 | P6 |
| 7 | Resend, Sentry, domain | 8 | P5, P7 |
| 8 | Load test, fix bottlenecks, production cut-over | 9 | P8 |

## 5. PO action checklist (agents cannot do these)
Agents: before each phase, list the open items from this table that block it.

| # | Action | Where | Status |
|---|---|---|---|
| P1 | Fill `OWNER_INPUTS.md` blockers: BACKEND_MIGRATION, COMMERCIAL, BUDGET_MONTHLY_CEILING, DEPLOY_REGION, GITHUB_VISIBILITY, TARGET_LANGUAGES, TEAM_SIZE, PROD_APPROVERS | `OWNER_INPUTS.md` | open |
| P2 | Type "approved" for `STACK.md` and `INTEGRATION_REGISTER.md` | chat | open |
| P3 | Create accounts + billing: Vercel **Pro** team (invite teammates), Neon, Upstash, Render, Cloudflare (R2), Doppler, Sentry, Resend | vendor sites | open |
| P4 | Install + log in CLIs on your machine: `vercel login` (**done**), `gh auth login` (gh 2.105 installed 2026-11-24 — **login pending**), `doppler login` | terminal | partly done |
| P5 | Domain: buy/choose it; add DNS records Vercel and Resend give you | registrar | open |
| P6 | GitHub repo settings: branch protection on `main` (**private repos need GitHub Pro or Team** — decide: upgrade, or keep the agent push rule); install CodeRabbit app; check Git LFS quota. Dependabot: **done**. Secret scanning/CodeQL: **done via CI** (gitleaks, CodeQL no-upload) | github.com → repo Settings | partly done |
| P7 | Token file moved out of the repo on 2026-11-24 to `%USERPROFILE%\.secrets\dangme-github-token` (owner-only access). Remaining: move it into Doppler/Credential Manager when Doppler exists; update the Claude Code GitHub MCP config with it and run `/mcp` | Doppler, Claude Code | partly done |
| P8 | Legal: privacy policy + terms for public users; data-residency check; licence/ToS decision for edge-tts/gTTS (C9) and model licence | lawyer / vendor terms | open |
| P9 | Language + cultural data decisions: language variant, orthography, string approver; classification of orature/cultural material (C14) | `OWNER_INPUTS.md` | open |
| P10 | Keep an offline backup of `models_professional/best_translator.pt` and any Android **release** signing key | your storage | open |
