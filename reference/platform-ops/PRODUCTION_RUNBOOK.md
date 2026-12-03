# PRODUCTION_RUNBOOK.md — releases, rollback, incidents

Last updated: 2026-11-25

Operational checklist for every environment. `DEPLOYMENT.md` records *what exists*; this file records
*what to do*. If the two disagree, fix both in the same change.

## 1. Environment inventory

| Environment | Web | API | Database | Deploy trigger |
|---|---|---|---|---|
| Local | http://localhost:3200 | http://localhost:8000 | Neon `dev` → `dangme` | none (manual) |
| Staging | `dangme-web` (`prj_gKUc6UYgbQVuOiXDp4WYdxWPfout`) | `dangme-api-staging` (`srv-dc332te7bikc73btigc0`) | Neon `dev` → `dangme_staging` | push to `main` |
| Legacy live | `dangme-kanelo` (`prj_bzpCDHsJzi0D3PDqtfksZajfq1iE`) | `dangme-legacy-api` (`srv-dc31v1rl550s73cina4g`) | Neon `main` → `dangme_legacy` | **manual only** |
| Production (new stack) | not created | not created | not created | — |

`dangme-kanelo` deploys production **only from the `production` branch** (set 2026-11-25). A push to
`main` produces a preview deployment, not a release. Promote by fast-forwarding `production` to the
approved `main` commit.

## 2. Approval policy

| Action | Who approves | Notes |
|---|---|---|
| Merge to `main` | PO | Squash merge only; CI, CodeQL, Secret scan green |
| Deploy to staging | automatic on `main` | No approval needed |
| Deploy the legacy live app | PO, explicitly | Both Vercel (`production` branch) and Render (manual deploy) |
| Production (new stack) | PO + approver from `OWNER_INPUTS` `PROD_APPROVERS` | Environment not created yet |
| Database migration on any shared environment | PO | Run after backup/PITR window is confirmed |
| Secret rotation | PO | Never print values; update Render/Vercel env, then redeploy |

Never deploy the legacy app during a translation-heavy period without warning the PO: learners use it
live, and Render free instances restart with a 30–60 s cold start.

## 3. Release checklist — staging (new stack)

1. Confirm `main` is green: `api`, `web`, `web (E2E smoke)`, `commits`, CodeQL, Secret scan.
2. Confirm the merge commit is the one you intend to ship (`git log --oneline -1 origin/main`).
3. Render `dangme-api-staging` auto-deploys; Vercel `dangme-web` auto-deploys.
4. Wait for both dashboards to report the new commit as live.
5. Run the smoke test:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\phase9\verify.ps1
```

6. Record the result in `PHASE_LOG.md` (date, commit, command, observed, pass/fail).

## 4. Release checklist — legacy live app

The legacy app serves real learners. It has no CI gate on its own deploy path beyond the repo CI.

1. PO approves the deploy in writing.
2. Confirm `main` is green and the commit is intended.
3. Fast-forward the release branch and push:

```powershell
git switch production
git pull --ff-only origin production
git merge --ff-only origin/main
git push origin production
```

4. Vercel `dangme-kanelo` builds the `production` branch automatically.
5. Render `dangme-legacy-api` has auto-deploy **off**: open the dashboard → **Manual Deploy** →
   **Deploy latest commit** (`main`).
6. Wait for the Render health check to pass, then verify sign-in, rules-only translation, and the
   leaderboard in the browser.
7. If email is configured, send one real confirmation email and confirm delivery.

## 5. Production bring-up (new stack) — not started

Blocked on PO decisions in `OWNER_INPUTS.md`: `COMMERCIAL`, `BUDGET_MONTHLY_CEILING`,
`DEPLOY_REGION`, `PROD_APPROVERS`. Order of operations once unblocked:

1. Neon project `dangme-prod`, database `dangme`, pgvector enabled, PITR on.
2. Render `dangme-api-prod` (Docker `apps/api/Dockerfile`), `dangme-worker-prod`, `dangme-redis-prod`.
3. Vercel project for the new web app, production branch `production`.
4. Clerk **production** instance; set `CLERK_SECRET_KEY` on Render and the publishable key on Vercel.
5. Sentry projects `dangme-api-prod`, `dangme-web-prod`; set `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`.
6. R2 bucket `dangme-production` + scoped token.
7. Doppler config `prd` as the source of truth; sync into Render/Vercel without printing values.
8. Custom domain, DNS, TLS; update Clerk allowed origins and `CORS_ORIGINS`.
9. Run migrations, then `scripts/phase9/verify.ps1 -ApiUrl <prod> -WebUrl <prod>`.
10. Load test with k6 before announcing.

## 6. Rollback

| Layer | Action | Time |
|---|---|---|
| Vercel web | Deployments → previous good production deployment → **Promote to Production** | < 1 min |
| Render API | Dashboard → Events → previous deploy → **Redeploy** | 1–3 min (free plan cold start) |
| Legacy Vercel | Reset `production` to the previous commit and push, or promote the previous deployment | < 1 min |
| Legacy Render | Dashboard → Events → previous deploy → **Redeploy** | 1–3 min |
| Database | Forward-fix with a new migration. Restore only from a Neon backup/PITR after PO approval | minutes–hours |

Never rewrite `main` history to roll back. Revert with a new commit so the audit trail survives.

## 7. Incident first 10 minutes

1. Confirm scope: which URL, which environment, since when.
2. Check the platform status: Render events, Vercel deployment status, Neon metrics.
3. If the last deploy correlates, roll back first, diagnose second.
4. Capture evidence before restarting: Render logs, Vercel build logs, Sentry event id (when wired).
5. Never paste secrets, tokens, connection strings, or user email addresses into chat, issues, or logs.
6. Record the incident and the fix in `PHASE_LOG.md` and, if policy changed, in `AGENTS.md`.

## 8. Secrets

- Runtime store today: Render env vars and Vercel env vars. Target: Doppler as source of truth.
- Local handoff folder: `%USERPROFILE%\.secrets\dangme\` (never inside the repo).
- Rotation: create the new value, update Render/Vercel, redeploy, verify, then revoke the old value.
- Handoff tooling: `scripts/handoff/` contains `check.ps1` (PRESENT/MISSING only) and dry-run-first
  `apply-gmail.ps1`, `apply-clerk.ps1`, `apply-sentry.ps1`. Add `-Apply` to write values; no script
  prints a secret. See `scripts/handoff/README.md`.
- The repo must stay clean: `gitleaks` runs on every push and fails on a detected secret.
