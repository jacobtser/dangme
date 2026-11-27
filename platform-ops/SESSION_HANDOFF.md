# SESSION_HANDOFF.md — takeover brief (updated 2026-11-26)

Any agent (Claude Code, OpenCode, Codex, …) taking over: read this first, then the repo-root `AGENTS.md` (§1 is the live state contract), then
`platform-ops/PRODUCTION_RUNBOOK.md` and `platform-ops/DEPLOYMENT.md`.

## 1. Where we stopped (2026-11-27)

| Item | State |
|---|---|
| Working copy | `C:\dev\dangme`. Never work in the old OneDrive copy. Never modify `bot3tts/` or Neon `main`. |
| `main` head | `10a75db` (PRs #39/#40/#41/#42/#43/#44/#46/#48 merged with PO approval). |
| Open PRs | **none** (PR #39 merged). verify.ps1 auth-enforced fix pending commit on branch. |
| `production` branch | `61a823f` - gates live legacy Vercel; intentionally behind `main`. Legacy Render auto-deploy off. |
| Live surfaces | `scripts/phase9/verify.ps1` 6/6 PASS (2026-11-27) after PR #39 staging deploy and legacy repoint/redeploy. |
| Secrets/readiness | `scripts/handoff/check.ps1`: Clerk/Gmail/Neon/Sentry READY; R2/Doppler/Google SA MISSING; `gmail_oauth.json` PRESENT; `RENDER_API_KEY` and Vercel CLI PRESENT. Env vars applied: Clerk on Render staging + Vercel web; Gmail on Render legacy; Sentry on Render staging/legacy + Vercel web/legacy. |
| Staging DB | Neon staging branch `br-winter-art-b7c7i0w2` (endpoint `ep-withered-paper-b75dlq7q...`, repointed Render staging `DATABASE_URL`). `alembic_version` fixed to only `f594e6a86c97`; `users` table and `jobs.owner_id` exist. |
| Legacy Neon branch | `br-royal-smoke-b7yzijdh` created from `main`; foreign-table check returned 0 rows for `orders, submissions, knowledge_*`. **Legacy DB repoint requires explicit maintenance-window PO approval; never modify Neon `main`.** |
| Tooling | `gh` logged in as `jacobtser`. Docker available for gitleaks. `py -3.11 -m uv` available. |

## 2. Work completed

### 2026-11-26 takeover (OpenCode)

- Merged PR #35 (`e1bbca9`, handoff refresh) after all 16 checks passed; pulled `main`.
- Start-of-session checks: `gh` logged in as `jacobtser`, 0 open PRs. Smoke 5/6 first run: legacy
  API `/health` 503 was a Render free cold start; it returned `healthy` 200 on retry.
- `check.ps1`: all PO key files MISSING, so no applier was run and nothing past the start-of-session
  checks is unblocked. The OpenCode session was moved out of the empty OneDrive folder, so the PO
  can delete it.

### Previous session (2026-11-25/26)

1. **Legacy deploy gate closed.** Vercel `dangme-kanelo` production branch changed from `main` to
   `production` (undocumented `PATCH https://vercel.com/api/v9/projects/{id}/branch`, body
   `{"branch":"production"}`). Verified via `GET https://vercel.com/api/v9/projects/{id}`:
   `link.productionBranch=production`. Recent `main` pushes produced no production deployment on
   `dangme-kanelo` (still `61a823f`); `dangme-web` deploys from `main` (now `e0f2693`).
2. **Dependabot queue cleared.** Closed 8 PRs touching frozen `bot3tts/` (#10, #12, #14, #20–24);
   merged #17, #18, #19, #25, #27; closed #26 (`@types/node` 26 ahead of Node 22) and #28
   (TypeScript 7 fails `web (lint, typecheck, unit, build)`). Requested `@dependabot rebase` on the
   ones that went dirty; merged them after rebase. **0 open PRs** before PR #31.
3. **`.github/dependabot.yml`** scoped to npm root, uv `apps/api`, and root github-actions.
   `bot3tts` ecosystems removed.
4. **Android APK workflow** `Build Android APK (v1.3)` (workflow id `428406935`) disabled manually
   (`state=disabled_manually`). Re-enable:
   `PUT /repos/jacobtser/dangme/actions/workflows/428406935/enable`.
5. **Stale branches deleted** locally and remotely: `feat/foundation`, `docs/post-merge-state`,
   `chore/repo-hygiene`, and 11 stale Dependabot/merged branches. Before PR #31, remote had only
   `main`, `production`, and the pre-existing user branch `feat/picture-nouns-from-translator` —
   **do not touch that branch**. PR #31 adds its own `chore/handoff-toolkit` branch.
6. **Docs added/updated**: `platform-ops/PRODUCTION_RUNBOOK.md` (release, rollback, incident,
   production bring-up), `scripts/phase9/verify.ps1` (staging + legacy live smoke), and `AGENTS.md`
   §1/§4/§7/§8 truth-ups.
7. **PR #31 (this branch)**: `scripts/handoff/` — `check.ps1` (PRESENT/MISSING only) and dry-run-first
   `apply-gmail.ps1`, `apply-clerk.ps1`, `apply-sentry.ps1` + `lib.ps1` + `README.md`. No script
   prints a secret; errors report HTTP status only. All scripts parse; all dry runs tested with
   dummy files that were then deleted.

## 3. Verified facts (do not re-derive)

- Staging API: https://dangme-api-staging.onrender.com - /health status=ok, /health/db pgvector=true. Render srv-dc332te7bikc73btigc0, free, Virginia, autoDeploy=yes. Auth enforced on /jobs/* when Clerk configured (verify script accepts 401 as auth-enforced).
- Staging web: https://dangme-web.vercel.app - project prj_gKUc6UYgbQVuOiXDp4WYdxWPfout, production branch main. Env: API_URL, Clerk publishable key configured.
- Legacy API: https://dangme-legacy-api.onrender.com - srv-dc31v1rl550s73cina4g, free, autoDeploy=no. /health returns status=healthy. Gmail API env vars configured; GROQ_API_KEY configured for mic STT.
- Legacy web: https://dangme-kanelo.vercel.app - prj_bzpCDHsJzi0D3PDqtfksZajfq1iE, production branch production. Env: FLASK_ORIGIN.
- Neon project calm-king-65599689: dev br-misty-wildflower-b7hvhszp (dangme), staging br-winter-art-b7c7i0w2 (dangme_staging, alembic_version=f594e6a86c97), legacy br-royal-smoke-b7yzijdh (dangme_legacy, repointed from main with PO approval 2026-11-27). **Never modify Neon main.**
- Vercel team team_42CKrpiBHsZdgDvcGdPRSCMx. Render/Vercel/GitHub credentials exist in env/CLI (never print). gh logged in as jacobtser.
- bot3tts/ is frozen. Never modify it.

## 4. What the PO still must do (human-only)

| Priority | Item | Handoff signal |
|---|---|---|
| P0 | Clerk two-account browser isolation confirmation on staging; adjust Clerk dashboard phone/country/restrictions as needed | Clerk verified |
| P0 | Sentry dashboard: confirm verification events visible, no PII/secrets | Sentry verified |
| P0 | Gmail end-to-end: register -> confirmation email -> sign-in on legacy with a controlled mailbox | Gmail verified |
| P0 | GitHub admin: branch protection on main, CodeRabbit install, secret-scanning decision, environments staging/production | GitHub admin done |
| P1 | Cloudflare R2 bucket + token -> r2_staging.json | R2 ready |
| P1 | Render billing upgrade for a real Celery worker | Render paid |
| P1 | Doppler project/configs/tokens -> doppler_stg.token, doppler_prd.token | Doppler ready |
| P1 | Fill <<FILL: ...>> values in platform-ops/OWNER_INPUTS.md | inputs updated |
| P2 | Domain, production infra approval, Google Sheets service account + specs, translation review | per item |

All handoff files go in %USERPROFILE%\.secrets\dangme\, one value per line, never in chat or git.

## 5. Exact next actions for the takeover agent

1. **Start of session** - gh auth status, git pull --ff-only on main, gh pr list, gh run list --branch main -L 4, then scripts\handoff\check.ps1.
2. **Clerk/Gmail/Neon/Sentry setup is done** (envs applied, staging/legacy branches repointed, PR #39 merged). Do not re-run setup steps unless a check shows drift.
3. **Pending verifications (PO):** Clerk two-account browser isolation on staging; Sentry dashboard event visibility/no PII; Gmail register->email->sign-in receipt on legacy. Assist with diagnosis only; do not claim verified without evidence.
4. **PR #41 merged** (worker-check auth message). Run scripts/phase9/verify.ps1 after deploys settle.
5. **If PO provides R2/Doppler/Sheets inputs:** wire them via handoff scripts/patterns, no secrets in chat/git, redeploy with explicit approval.
6. **Port legacy features one by one** after verifications: translation -> TTS -> games -> orature. Keep ot3tts/ frozen; port behavior into new stack. PO must review Dangme output; agent must not judge correctness. Never invent Dangme strings.

## 6. Hard constraints

- Confirm before destructive or outward-facing actions (deploys, prod DB, pushes). The PO granted
  "agent builds and runs commands itself", but approval still applies to production/live actions.
- Multi-user is a foundation requirement: never assume a single shared user or data.
- No secrets/PII in files, logs, commits, or chat. `gitleaks` runs on every push.
- OpenAPI is the contract; regenerate `packages/api-client` after any API change.
- Long work belongs in Celery with a `jobs` row and idempotency key.
- Keep `AGENTS.md` §1 and §8 true in every change.


## Update 2026-11-27
- Legacy neural translation fixed on Render free: PRs #44/#46/#48 merged, CT2 int8 shipped, `/health` reports `ct2`.
