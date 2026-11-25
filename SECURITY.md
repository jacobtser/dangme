# Security policy

## Reporting a vulnerability

Do **not** open a public issue. Email the PO at the address registered on the GitHub account
`jacobtser`, or use GitHub's private vulnerability reporting on this repository
(Security → Advisories → New draft security advisory).

Include: affected component, reproduction steps, impact, and any suggested fix.

## Scope

This repository holds the Dangme platform (new stack in `apps/` + `packages/`) and the frozen
legacy app in `bot3tts/`. Reports about either are in scope.

## Secrets

- Never commit secrets, API keys, tokens, passwords, service-account JSON, or real PII.
- Local secrets live in gitignored `.env` files (`apps/api/.env`, `apps/web/.env.local`,
  `bot3tts/.env`) and `.secrets/`.
- Staging/production secrets are set in Render / Vercel env vars today; Doppler is the target.
- If a secret is committed, rotate it first, then remove it from history.

## Baseline controls (target state)

| Control | Status |
|---|---|
| CodeQL (Python + TypeScript) | workflow added |
| Dependabot (GitHub Actions, npm, uv) | config added |
| Secret scanning + push protection | enable in GitHub repo settings (admin) |
| Branch protection on `main` | enable after the foundation PR runs (admin) |
| CodeRabbit review | config added; install the GitHub app |
| Dependency review action | planned |
