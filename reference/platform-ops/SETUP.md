# SETUP.md — local development baseline

Last updated: 2026-11-25

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | 24.x | via fnm or the installer |
| pnpm | 12.23.0 | via corepack |
| Python | 3.12 | managed by `uv`; never system Python |
| uv | latest | `uv sync` in `apps/api` |
| Git | latest | GitHub access via credential manager |

Docker is **not** required locally; the database is Neon `dev`.

## First run

```powershell
pnpm install
cd apps/api
uv sync
cd ../..
powershell -ExecutionPolicy Bypass -File scripts\dev-all.ps1
```

| Part | URL |
|---|---|
| New web | http://localhost:3200 |
| New API docs | http://localhost:8000/docs |
| Legacy learner app | http://localhost:3100 |
| Legacy Flask | http://localhost:10000 |
| Mail catcher | SMTP 127.0.0.1:1025 |

Port 3000 is reserved for another app; do not use it.

## Env files

Copy `apps/api/.env.example` → `apps/api/.env` and `apps/web/.env.example` → `apps/web/.env.local`.
Never commit them. Legacy `bot3tts/.env` is separate.

## Daily checks

```powershell
pnpm --filter @dangme/web lint
pnpm -r typecheck
pnpm --filter @dangme/web test
pnpm --filter @dangme/web test:e2e
```

API checks are listed in `CODE_REVIEW.md`.
