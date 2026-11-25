# SECURITY.md — controls and current status

Last updated: 2026-11-25

The repository-level policy is in [`../SECURITY.md`](../SECURITY.md). This file tracks enforcement.

## Controls

| Control | Artifact | Status |
|---|---|---|
| CodeQL (Python, TypeScript, Actions) | `.github/workflows/codeql.yml` | ✅ run on PR #16: success (v4, SARIF artifact) |
| Dependabot (Actions, npm, uv, legacy pip/npm) | `.github/dependabot.yml` | written |
| Secret scanning + push protection | GitHub repo settings | **not enabled** — private repo needs paid Secret Protection; gitleaks workflow is the interim |
| Gitleaks secret scan | `.github/workflows/secret-scan.yml` | ✅ run on PR #16: success |
| Branch protection on `main` | GitHub repo settings | **not enabled** — PO must decide reviewer policy (self-approval would block the sole human) |
| CodeRabbit | `.coderabbit.yaml` | config written; app not installed |
| Conventional commits | `commitlint.config.mjs` + CI `commits` job | ✅ run on PR #16: success |
| Dependency review | — | planned |
| Sentry | DSN hook in `apps/api/app/main.py` | no DSN yet |
| Doppler | — | not configured; Render/Vercel env vars are the interim store |

## Secret handling

- Local: gitignored `.env` files and `.secrets/`.
- Staging: Render/Vercel environment variables.
- Never log connection strings, tokens, or PII.
- If a secret leaks: rotate first, then purge history.

## Hardening backlog

- Enable GitHub secret scanning and push protection.
- Enforce branch protection + required checks.
- Add rate limiting to public auth endpoints once auth exists.
- Add signed URLs (R2) before file uploads ship.
