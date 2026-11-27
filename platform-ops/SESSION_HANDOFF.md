# SESSION_HANDOFF.md — takeover brief (updated 2026-11-26)

Any agent (Claude Code, OpenCode, Codex, …) taking over: read this first, then the repo-root `AGENTS.md` (§1 is the live state contract), then
`platform-ops/PRODUCTION_RUNBOOK.md` and `platform-ops/DEPLOYMENT.md`.

## 1. Where we stopped (2026-11-26)

| Item | State |
|---|---|
| Working copy | `C:\dev\dangme` (moved out of OneDrive). The old `OneDrive\Desktop\pps\bot3tts` is empty; the PO deletes it once no session has it open. Never work there. |
| `main` head | `e1bbca9` (PR #35, handoff refresh). PR checks and post-merge CI/CodeQL/Secret scan on `main` green. |
| Open PRs | **none**. #35 (`e1bbca9`, handoff refresh) squash-merged 2026-11-26 with PO approval. #32 (`ff08eb4`), #33 (`ededf09`, data/model/image notices) and #34 (`092dd0e`) squash-merged 2026-11-25. Branch deletion is the PO's job. |
| Remote branches | `main`, `production`, `feat/picture-nouns-from-translator` (PO branch, squash-merged as #15; PO plans to delete it), `docs/model-swap-notes` (leftover from squash-merged #34; matches `main` apart from #35). Agents must not delete branches. |
| `production` branch | `61a823f` — gates the live legacy Vercel app; intentionally behind `main`. Last `dangme-kanelo` production deploy 2026-11-25 13:43 UTC (gate held through the merges). |
| Live surfaces | `scripts/phase9/verify.ps1` 2026-11-26: 5/6 first run — legacy API `/health` returned 503 (Render free cold start) then `healthy` 200 on retry; staging API/web and legacy web passed. |
| Secrets | `scripts/handoff/check.ps1` (2026-11-26): every key file MISSING, including `RENDER_API_KEY` user env; only Vercel CLI auth PRESENT. Readiness groups Clerk/Gmail/Neon/Sentry all `waiting`. |
| Tooling | `gh` CLI logged in as `jacobtser` (path `C:\Program Files\GitHub CLI\gh.exe`; not on Git Bash PATH). The GitHub MCP server's stored token is rejected (401); use `gh`. CodeRabbit CLI logged in. Docker available for gitleaks. |
| Model | `bot3tts/checkpoints/best` = en2dag MarianMT from the translator project (swapped 2026-11-24); backup `checkpoints/best_backup_20261124`. Licences and privacy rules: `platform-ops/DATA_AND_MODEL_NOTICES.md`. |
| Parallel sessions | A translator/corpus session (`final-model-training-*`) works in the separate training workspace and only adds new dangme files via its own PRs. Pull `main` before editing; check open PRs to avoid overlap. |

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

- Staging API: https://dangme-api-staging.onrender.com — `/health` `status=ok`, `/health/db`
  `pgvector=true`, idempotent `/jobs/ping` succeeds. Render service `srv-dc332te7bikc73btigc0`,
  free, Virginia, `autoDeploy=yes`, currently live at `e0f2693`.
- Staging web: https://dangme-web.vercel.app — project `prj_gKUc6UYgbQVuOiXDp4WYdxWPfout`,
  production branch `main`, live at `e0f2693`. Env key: `API_URL`.
- Legacy API: https://dangme-legacy-api.onrender.com — `srv-dc31v1rl550s73cina4g`, free,
  `autoDeploy=no`, live at `f152e48`. `/health` returns `status=healthy` (not `ok`).
- Legacy web: https://dangme-kanelo.vercel.app — project `prj_bzpCDHsJzi0D3PDqtfksZajfq1iE`,
  production branch `production`, live at `61a823f`. Env key: `FLASK_ORIGIN`.
- Vercel team: `team_42CKrpiBHsZdgDvcGdPRSCMx`. Vercel CLI token at
  `%APPDATA%\com.vercel.cli\Data\auth.json` (never print it). `vercel whoami` → `jacobtser`.
- Render API key is the **user** env var `RENDER_API_KEY` (never print it).
- GitHub token: `git credential fill`; scopes `gist, repo, workflow`. `gh` CLI is logged in as
  `jacobtser` (since 2026-11-25). GitHub API via `Invoke-RestMethod`/`Invoke-WebRequest` works; use
  `-ContentType 'application/json'` for POST/PATCH/PUT.
- Missing local tools: `pg_dump`, `psql`, `neonctl`, `wrangler`, `doppler`, `sentry-cli`.
- `bot3tts/` is frozen. Never modify it. Legacy DB `dangme_legacy` is on Neon `main`, shared with
  another app; never point local or tests there.

## 4. What the PO still must do (human-only)

Full click-by-click steps were given in chat; condensed here.

| Priority | Item | Handoff signal |
|---|---|---|
| P0 | Clerk app + keys → `clerk_publishable_key.txt`, `clerk_secret_key.txt` | `Clerk keys ready` |
| P0 | Gmail API OAuth Desktop client, consent screen published, run `scripts/gmail_oauth.py` | `Gmail consent done` |
| P0 | Neon API key → `neon_api_key.txt` (or console branch creation) | `Neon key ready` |
| P0 | GitHub admin: branch protection on `main` (0 approvals while sole admin), CodeRabbit install, secret-scanning decision, environments `staging`/`production` | `GitHub admin done` |
| P1 | Sentry DSNs → `sentry_api_dsn.txt`, `sentry_web_dsn.txt` | `Sentry ready` |
| P1 | Cloudflare R2 bucket + token → `r2_staging.json` | `R2 ready` |
| P1 | Render billing upgrade for a real Celery worker | `Render paid` |
| P1 | Doppler project/configs/tokens → `doppler_stg.token`, `doppler_prd.token` | `Doppler ready` |
| P1 | Fill `<<FILL: …>>` values in `platform-ops/OWNER_INPUTS.md` | `inputs updated` |
| P2 | Domain, production infra approval, Google Sheets service account + specs, translation review | per item |

All handoff files go in `%USERPROFILE%\.secrets\dangme\`, one value per line, never in chat or git.

## 5. Exact next actions for the takeover agent

1. **Start of session** — in PowerShell (where `gh` is on PATH; in Git Bash first run
   `export PATH="$PATH:/c/Program Files/GitHub CLI"`): `gh auth status`, `git pull --ff-only` on `main`,
   `gh pr list`, `gh run list --branch main -L 4`, then
   `scripts\handoff\check.ps1` to see which PO key files have arrived.
2. **Nothing else is unblocked** until the PO sends a signal below. Do not start feature ports early.
3. **If PO says "Clerk keys ready"** — run `scripts\handoff\apply-clerk.ps1` (dry run), then `-Apply`;
   then implement Clerk auth on the new stack (read `apps/web/node_modules/next/dist/docs/` first:
   Next 16 uses `src/proxy.ts`, not `middleware.ts`). Add `@clerk/nextjs`, protect BFF routes,
   verify Clerk JWTs in FastAPI, add a `users` table keyed by Clerk `sub`, add ownership columns,
   and prove two accounts cannot read each other's data. Do not invent Dangme strings.
4. **If PO says "Gmail consent done"** — run `apply-gmail.ps1` dry run + `-Apply`, then ask PO to
   approve a manual Render deploy of `dangme-legacy-api`; test register → email → sign-in.
5. **If PO says "Neon key ready"** — create Neon branch `staging` from `dev`, repoint staging DB;
   create branch `legacy` from `main`, **list and confirm** the foreign tables (`orders`,
   `submissions`, `knowledge_*`) before dropping them inside that branch only; repoint legacy DB in
   an approved maintenance window. Never modify Neon `main`.
6. **If PO says "Sentry ready"** — run `apply-sentry.ps1` dry run + `-Apply`, redeploy, fire a test
   error, confirm no PII.
7. **Port legacy features one by one** only after the above: translation → TTS → games → orature.
   PO must review Dangme output; the agent must not judge correctness.

## 6. Hard constraints

- Confirm before destructive or outward-facing actions (deploys, prod DB, pushes). The PO granted
  "agent builds and runs commands itself", but approval still applies to production/live actions.
- Multi-user is a foundation requirement: never assume a single shared user or data.
- No secrets/PII in files, logs, commits, or chat. `gitleaks` runs on every push.
- OpenAPI is the contract; regenerate `packages/api-client` after any API change.
- Long work belongs in Celery with a `jobs` row and idempotency key.
- Keep `AGENTS.md` §1 and §8 true in every change.
