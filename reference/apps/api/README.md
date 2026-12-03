# Dangme API

FastAPI service and Celery worker for the new stack. See the repo-root `AGENTS.md` for
commands and deployment rules.

## Translation corrections

Corrections are moderated: authenticated users submit a proposed replacement, and only an
account listed in `CORRECTION_APPROVERS` may approve or reject it. The allowlist accepts
Clerk user ids or email addresses, comma-separated. **An empty allowlist means nobody can
approve** — moderation is deny-by-default.

| Route | Purpose |
|---|---|
| `POST /corrections` | Submit a proposal (pending; `Idempotency-Key` supported) |
| `GET /corrections` | List your own proposals; approvers see all |
| `POST /corrections/{id}/approve` | Approve a pending proposal |
| `POST /corrections/{id}/reject` | Reject a pending proposal |
| `GET /corrections/effective` | Approved overrides for the translation layer |
| `GET /corrections/resolve?direction=...&source=...` | One approved override, or `null` |

Every write appends an `audit_log` row without storing the submitted text there. Approved
rows become effective immediately, so a translation service can call `/corrections/resolve`
before a model and use the verified translation instead. `bot3tts/` is unchanged.
