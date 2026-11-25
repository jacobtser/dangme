## Summary

<!-- What changed and why. Link the issue or PO request. -->

## Changes

-

## Test plan

<!-- Commands run and what you saw. -->

- [ ] `cd apps/api && uv run ruff check . && uv run ruff format --check . && uv run mypy app && uv run pytest -q`
- [ ] `pnpm --filter @dangme/web lint && pnpm -r typecheck && pnpm --filter @dangme/web test && pnpm --filter @dangme/web build`
- [ ] `pnpm --filter @dangme/web test:e2e`
- [ ] OpenAPI export + client regenerated if the API changed

## Risk and rollback

<!-- Blast radius, migration/rollback notes, feature flags. -->

## Checklist

- [ ] No secrets, PII, or credentials in code, logs, or commits
- [ ] `bot3tts/` untouched (frozen legacy app)
- [ ] New env vars documented in `.env.example` and the deployment notes
- [ ] Migration is forward-only and reviewed (if any)

## Large PR justification

<!-- Required when this PR changes more than 400 lines. Explain why it cannot be split. -->
