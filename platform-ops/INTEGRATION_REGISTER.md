# INTEGRATION_REGISTER.md

Status: **Phase 0 draft — awaiting PO input.** Last updated: 2026-11-23.
Every `<<FILL: KEY>>` is answered in `OWNER_INPUTS.md` and then copied here by the agent.
No secrets in this file — only *where* each secret lives.

## 1. GitHub repository
| Field | Value |
|---|---|
| Repo URL | `https://github.com/jacobtser/dangme.git` |
| Owner (user/org) | `<<FILL: GITHUB_OWNER>>` |
| Visibility | `<<FILL: GITHUB_VISIBILITY>>` (private repos: CodeQL + secret scanning need paid GitHub security add-ons — verify) |
| Default branch | `main` (observed locally) |
| Remote configured locally | Yes — `origin` → `jacobtser/dangme` (observed 2026-11-23) |
| Large files | Git LFS for `*.pt` (`.gitattributes` at repo root) |
| Merge method | Squash only |
| Branch protection on `main` | PR required · 1 human approval · CodeRabbit review · required checks green · no force push · no direct push · linear history |
| Required checks | `lint`, `typecheck`, `unit`, `e2e-smoke`, `security-scan`, `build` |
| Release tags | `vX.Y.Z` |
| Last verified | — |

## 2. Environments
| Env | Trigger | Approval | Web | API / workers | DB | Cache | Secrets config (Doppler) |
|---|---|---|---|---|---|---|---|
| local | manual | — | `localhost` | Docker Compose | Postgres 16 container | Redis 7 container | `dev` |
| staging | merge to `main` | automatic | Vercel preview/staging | Render staging services | Neon branch/project `staging` | Upstash `staging` | `stg` |
| production | tag `vX.Y.Z` | **manual** (GitHub environment reviewer) | Vercel production | Render production services | Neon `production` | Upstash `production` | `prd` |

Region / data residency: `<<FILL: DEPLOY_REGION>>`. All providers must be pinned to the same region family where offered.

## 3. External services
| Service | Purpose | Envs | Credential name(s) | Stored in | Rotation | Owner | Last verified |
|---|---|---|---|---|---|---|---|
| Vercel | Web hosting | stg, prd | `VERCEL_TOKEN` (CI only, if used) | Doppler → GitHub env secret | 90 days | PO (assumed) | — |
| Render | API, workers | stg, prd | `RENDER_DEPLOY_HOOK_*` | Doppler → GitHub env secret | 90 days | PO (assumed) | — |
| Neon | Postgres | stg, prd | `DATABASE_URL`, `DATABASE_URL_MIGRATOR`, `DATABASE_URL_READONLY` | Doppler | 90 days | PO (assumed) | — |
| Upstash | Redis | stg, prd | `REDIS_URL` | Doppler | 90 days | PO (assumed) | — |
| Render Key Value `dangme-redis-dev` | Redis (local dev broker) | dev | `REDIS_URL` | `apps/api/.env` (local, gitignored); IP allow-list = dev laptop | on IP change | PO | 2026-11-24 |
| Cloudflare R2 | Objects, backups | all | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_*` | Doppler | 90 days | PO (assumed) | — |
| Clerk | Auth | all | `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Doppler | on incident | PO (assumed) | — |
| Resend | Email | stg, prd | `RESEND_API_KEY` | Doppler | 90 days | PO (assumed) | — |
| Sentry | Errors | all | `SENTRY_DSN`, `SENTRY_AUTH_TOKEN` (CI) | Doppler | 180 days | PO (assumed) | — |
| PostHog | Analytics/flags | stg, prd | `NEXT_PUBLIC_POSTHOG_KEY` | Doppler | on incident | PO (assumed) | — |
| Doppler | Secrets | all | `DOPPLER_TOKEN` (service token per env) | GitHub env secret / Render / Vercel | 90 days | PO (assumed) | — |
| Google Cloud | Sheets API (+ Translation) | stg, prd | `GOOGLE_SA_JSON` (service-account key, base64) | Doppler only — never committed | 90 days | PO (assumed) | — |
| Anthropic / OpenAI | LLM | stg, prd | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` | Doppler | 90 days | PO (assumed) | — |
| ElevenLabs | Premium TTS | stg, prd | `ELEVENLABS_API_KEY` | Doppler | 90 days | PO (assumed) | — |
| DeepL | MT | stg, prd | `DEEPL_API_KEY` | Doppler | 90 days | PO (assumed) | — |
| Langfuse | LLM traces | stg, prd | `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` | Doppler | 180 days | PO (assumed) | — |
| CodeRabbit | PR review | — | GitHub App install (no secret) | GitHub | — | PO (assumed) | — |
| Chromatic | Visual diffs | CI | `CHROMATIC_PROJECT_TOKEN` | GitHub Actions secret | 180 days | PO (assumed) | — |

Legacy credentials to retire (from `.env.example`, see `STACK.md §7`): Firebase `*`, `GROQ_API_KEY`, `DEEPSEEK_API_KEY`, `OPENROUTER_*`, `MAIL_*`.

## 4. Google Sheets register
Google Workspace type: `<<FILL: GOOGLE_ACCOUNT_TYPE>>` (Workspace domain or personal Gmail).
Service accounts allowed by admin: `<<FILL: WORKSPACE_SA_POLICY>>` — if blocked, **stop** and get an admin decision.
Service-account email: recorded after Phase 7 (not a secret).

One row per sheet **tab**. Copy the block in `OWNER_INPUTS.md §5` for each sheet.

| ID | Sheet URL | Tab | Purpose | Direction | Frequency | Key column | Schema version | Owner | PII class | SA role | Last verified |
|---|---|---|---|---|---|---|---|---|---|---|---|
| S1 | `<<FILL: SHEET_1_URL>>` | `<<FILL: SHEET_1_TABS>>` | `<<FILL: SHEET_1_PURPOSE>>` | `<<FILL: SHEET_1_DIRECTION>>` | `<<FILL: SHEET_1_FREQUENCY>>` | `<<FILL: SHEET_1_KEY>>` | v1 | `<<FILL: SHEET_1_OWNER>>` | `<<FILL: SHEET_1_PII>>` | viewer (import) / editor (export) | — |

Rules applied to every row:
- `regulated` PII or sensitive cultural material → **refused** unless written approval is linked here.
- `two-way` → refused unless the tab has `updated_at`, a lock column, and conflict rules in `GOOGLE_SHEETS.md`.
- Tests run against a **copy** of the sheet, never the production sheet.

Candidate data observed in repo (not registered; needs PO classification): `Dangme Phonetics.xlsx`, `DANGME TTS SOFTWARE.xlsx` (gitignored), `data/orature_provenance.json` (marked private — treat as sensitive cultural material).

## 5. Sync map
| Sheet/tab | Direction | Runner | Target | Write mode | Idempotency key | Error path | Audit |
|---|---|---|---|---|---|---|---|
| S1 / tab | import | Celery task `sheets.import` | Postgres staging table → upsert | upsert by key column | `sha256(sheet_id, tab, key, row_hash)` | `_errors` tab + `sync_errors` table | `sync_runs` |
| (export example) | export | Celery task `sheets.export` | Sheet bounded range | overwrite range or append w/ dedupe | `sha256(sheet_id, tab, run_window)` | `sync_errors` table | `sync_runs` |

`sync_runs` columns: `id, sheet_id, tab, direction, schema_version, started_at, finished_at, rows_read, rows_written, rows_failed, error_summary, triggered_by`.

## 6. Quotas and limits (verify in Phase 7 — do not rely on these until confirmed)
| Service | Limit to confirm | Official source | Our control |
|---|---|---|---|
| Google Sheets API | Read/write requests per minute per project and per user | developers.google.com/sheets/api/limits | Batch reads (`batchGet`), batch writes, cache, token bucket in Redis |
| Neon | Compute hours, storage, branches on chosen plan | neon.com/docs | Alerts at 80% |
| Upstash | Commands/day, bandwidth | upstash.com/docs | Alerts at 80% |
| Render | Free-tier spin-down, build minutes | render.com/docs | Paid instance for prod API |
| Vercel | Hobby plan is non-commercial; function limits | vercel.com/docs | Pro if commercial |
| LLM / TTS / MT APIs | Rate limits and monthly spend | vendor docs | Per-env budget caps, Redis rate limits |

## 7. Failure handling (all integrations)
| Failure | Behaviour |
|---|---|
| 429 / quota | Exponential backoff with jitter: base 1 s, factor 2, max 5 attempts, cap 60 s; then fail run |
| 5xx / network | Same retry policy; idempotency key prevents duplicates |
| 4xx auth (401/403) | No retry; alert owner; mark run `failed_auth` |
| Header mismatch (sheets) | Reject whole run before writing; log missing/unknown columns |
| Row validation error | Skip row, write to error tab + `sync_errors`; run continues |
| Partial run | Record counts; next run resumes by idempotency key |
| Every run | One `sync_runs` / audit row; no PII or secrets in logs |
