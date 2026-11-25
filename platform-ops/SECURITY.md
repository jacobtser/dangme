# SECURITY.md — controls and current status

Last updated: 2026-11-25

The repository-level policy is in [`../SECURITY.md`](../SECURITY.md). This file tracks enforcement.

## Controls

| Control | Artifact | Status |
|---|---|---|
| CodeQL (Python, TypeScript) | `.github/workflows/codeql.yml` | written, not run yet |
| Dependabot (Actions, npm, uv) | `.github/dependabot.yml` | written |
| Secret scanning + push protection | GitHub repo settings | **not enabled** (needs admin) |
| Branch protection on `main` | GitHub repo settings | **not enabled** (needs admin) |
| CodeRabbit | `.coderabbit.yaml` | config written; app not installed |
| Conventional commits | `commitlint.config.mjs` + CI `commits` job | written |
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
