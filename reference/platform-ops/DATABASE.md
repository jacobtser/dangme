# DATABASE.md — Postgres, pgvector, migrations

Last updated: 2026-11-25

## Instances

| Use | Neon project | Branch | Database | Notes |
|---|---|---|---|---|
| Local dev | `calm-king-65599689` | `dev` (`br-misty-wildflower-b7hvhszp`) | `dangme` | pgvector enabled |
| Staging | same project | same `dev` branch | `dangme_staging` | separate database, same branch |
| Production | same project | **do not use `main`** | — | `main` belongs to another app (`orders`, `submissions`, `knowledge_*`); create a dedicated Neon project or branch before production |

## Rules

- Postgres 16 + pgvector only.
- One schema source: SQLAlchemy 2 models + Alembic. No ad-hoc DDL.
- Migrations are forward-only and reviewed. Run after a backup, before the new API.
- snake_case everywhere; UUIDv7 primary keys; `timestamptz` timestamps.
- Embeddings store model id + version; index with HNSW.
- Local/tests must never point at Neon `main`.
- No PII or secrets in logs; connection strings stay in env vars.

## Local commands

```powershell
cd apps/api
uv run alembic upgrade head
uv run python -m scripts.export_openapi
```

Create a revision:

```powershell
cd apps/api
uv run alembic revision --autogenerate -m "describe change"
```

## Staging commands

```powershell
cd apps/api
$env:DATABASE_URL = "<dangme_staging connection string>"
uv run alembic upgrade head
```

## Backup and restore

- Neon provides point-in-time restore; the exact retention depends on the Neon plan.
- A restore drill has **not** been run yet. Required before production launch.
- Roles: legacy production uses `dangme_app` on database `dangme_legacy`; the new stack uses the
  Neon role embedded in `DATABASE_URL`. Separate read-only/migrator roles are still to be created.
