# DEPLOYMENT.md — environments, releases, rollback

Last updated: 2026-11-25

## Environments

| Environment | Web | API | Database | Status |
|---|---|---|---|---|
| Local | http://localhost:3200 | http://localhost:8000 | Neon `dev` branch, database `dangme` | working |
| Staging | Vercel project `dangme-web` | Render `dangme-api-staging` | Neon `dev` branch, database `dangme_staging` | provisioned 2026-11-25 |
| Real-user (legacy, live) | Vercel `dangme-kanelo` | Render `dangme-legacy-api` | Neon `main` branch, database `dangme_legacy` | live 2026-11-24; email blocked; legacy DB on a shared Neon branch is the remaining gap (below) |
| Production (new stack) | not created | not created | Neon `main` is **reserved for another app**; a dedicated project/branch is required | pending |

### Staging details

| Item | Value |
|---|---|
| Render service | `dangme-api-staging` · `srv-dc332te7bikc73btigc0` · free · Virginia |
| Render API URL | https://dangme-api-staging.onrender.com |
| Render dashboard | https://dashboard.render.com/web/srv-dc332te7bikc73btigc0 |
| Render branch | `main`, auto-deploy on commit |
| Docker | context `apps/api`, file `apps/api/Dockerfile`, health check `/health` |
| Vercel project | `dangme-web` · `prj_gKUc6UYgbQVuOiXDp4WYdxWPfout` · root `apps/web` |
| Vercel production branch | `main`; production deploys from `main` after PR #16 |
| Web env | `API_URL=https://dangme-api-staging.onrender.com` |
| Redis | Render Key Value `dangme-redis-dev` exists, but staging API runs `REDIS_URL=""` (Celery eager) until a paid background worker is approved |

### Real-user legacy details

| Item | Value |
|---|---|
| Render service | `dangme-legacy-api` · `srv-dc31v1rl550s73cina4g` · free · Virginia |
| Render API URL | https://dangme-legacy-api.onrender.com |
| Deploy policy | branch `main`, auto-deploy **off** (set 2026-11-25); manual deploy after approval |
| Docker | context repo root, file `deploy/legacy-api/Dockerfile`, health check `/health` |
| Vercel project | `dangme-kanelo` · `prj_bzpCDHsJzi0D3PDqtfksZajfq1iE` · root `bot3tts/bot11-web` |
| Vercel production branch | `production` (set 2026-11-25); pushes to `main` create preview deployments only |
| Database | Neon `main` branch, database `dangme_legacy`, role `dangme_app` |
| Known blocker | Render free blocks outbound SMTP; email handled by Gmail API once OAuth env is set |

### API environment variables

| Key | Staging value |
|---|---|
| `ENVIRONMENT` | `staging` |
| `DATABASE_URL` | Neon `dangme_staging` (`postgresql+psycopg://…?sslmode=require`) |
| `REDIS_URL` | empty (eager Celery) |
| `CORS_ORIGINS` | the Vercel web origins |
| `SENTRY_DSN` | empty until the PO provides a DSN |

Secrets are set in the Render/Vercel dashboards, never in the repo.

## Release flow (target)

1. PR into `main`; CI (`api`, `web`, `e2e`, `commits`, legacy `backend`/`frontend`), CodeQL, and
   Secret scan must pass.
2. Squash merge. Vercel deploys the web app from `main`; Render deploys the API service tracking the
   merged branch.
3. Tag `vX.Y.Z` when the release is accepted.

Current state: PR #16 squash-merged to `main` as `cf64310`; `main` CI/CodeQL/Secret scan are green.
Branch protection and the CodeRabbit app are not yet enabled (PO/admin decision). `dangme-web`
(staging) deploys production builds from `main`. The legacy `dangme-kanelo` app deploys production
only from the `production` branch (set 2026-11-25), so a push to `main` now produces a preview, not
a release; promote by fast-forwarding `production`. Render `dangme-api-staging` tracks `main` with
auto-deploy, which is appropriate for staging. `dangme-legacy-api` serves real learners, so its
auto-deploy was **disabled 2026-11-25**: it still deploys from `main` but only on a manual, approved
trigger, in line with the production approval policy. The release and rollback steps are in
[`PRODUCTION_RUNBOOK.md`](PRODUCTION_RUNBOOK.md).

## Open deployment gaps (recorded 2026-11-25)

| Gap | Current state | Required action |
|---|---|---|
| Legacy database shares Neon `main` | Database `dangme_legacy` (used by the live legacy app) is on the Neon `main` branch, which also hosts another app's databases. Isolation is by database name, not by branch. | Create a dedicated Neon branch or project for the legacy app and migrate with a dump/restore in a maintenance window. PO approval required; do not migrate during a normal deploy. |
| Legacy web production gate | **Resolved 2026-11-25.** `dangme-kanelo` production branch is `production`; pushes to `main` deploy previews only. | Release by fast-forwarding `production` to the approved `main` commit (`PRODUCTION_RUNBOOK.md` §4). |
| Legacy API deploy gate | Auto-deploy disabled 2026-11-25; branch `main`, manual deploy only. | No action; deploy manually after approval. |

The legacy database gap predates PR #29 and is not introduced by the docs update. Until it is
resolved, do not describe the legacy environment as fully compliant with the production approval
policy.

## Migrations

Free Render services have no pre-deploy command, so migrations are explicit:

```powershell
cd apps/api
$env:DATABASE_URL = "<staging url>"
uv run alembic upgrade head
```

Rules: forward-only, reviewed, run **after** a backup and **before** the new API instance.

## Rollback

| Layer | Action |
|---|---|
| Render API | Dashboard → Events → previous deploy → **Redeploy** |
| Vercel web | Deployments → previous successful production deployment → **Promote to Production** |
| Database | forward-fix with a new migration; restore only from a Neon backup/PITR after approval |

## Known limits

- Render free web services sleep and cold-start in ~30–60 s.
- Render background workers require a paid plan, so staging runs Celery eagerly.
- Staging and local share the Neon `dev` branch (separate databases). Move staging to its own Neon
  branch before real-user testing.
- No custom domain yet.
