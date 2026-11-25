# CODE_REVIEW.md — required checks and review policy

Last updated: 2026-11-25

## Required checks per PR

| Check | Workflow / command |
|---|---|
| API lint, format, types, unit, OpenAPI drift | `.github/workflows/ci.yml` → `api` |
| Web lint, typecheck, unit, build | `.github/workflows/ci.yml` → `web` |
| E2E smoke (Playwright) | `.github/workflows/ci.yml` → `e2e` |
| Conventional commits | `.github/workflows/ci.yml` → `commits` |
| Security analysis | `.github/workflows/codeql.yml` |
| AI review | CodeRabbit (`.coderabbit.yaml`) |

## Rules

- Every PR gets CodeRabbit review; critical security findings block merge.
- One human approval, squash merge, no force pushes, no direct pushes to `main`.
- PRs over 400 changed lines need a written justification in the PR template.
- Generated files are excluded from review: `packages/api-client/src/schema.d.ts`,
  `openapi.json`, lockfiles, `bot3tts/`.
- `bot3tts/` is frozen. A PR that changes it must be rejected unless the PO explicitly asks.

## Local equivalent

```powershell
cd apps/api
uv run ruff check .; uv run ruff format --check .; uv run mypy app; uv run pytest -q

cd ../..
pnpm --filter @dangme/web lint
pnpm -r typecheck
pnpm --filter @dangme/web test
pnpm --filter @dangme/web build
pnpm --filter @dangme/web test:e2e
```
