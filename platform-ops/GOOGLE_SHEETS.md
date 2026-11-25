# GOOGLE_SHEETS.md — integration policy and status

Last updated: 2026-11-25

## Status

**Not started.** No sheet URL, tab list, header row, key column, or direction has been supplied.
`OWNER_INPUTS.md` §5 still has every `SHEET_*` value unfilled.

## Rules (apply when it starts)

- Sheets is not a database. Access only through FastAPI/Celery, never the browser.
- Service account auth; the service-account JSON lives in the secret store, never the repo.
- One-way import is the default. Two-way requires `updated_at`, a lock column, and an audit log.
- Each sheet defines: schema, stable key column, direction, schedule, owner, PII class, error path.
- Headers are a versioned contract. A header change is a migration, not an edit.
- Every run writes a `sync_runs` audit row (start, end, rows read/written, errors).
- Sync must be idempotent: a second run with no source changes writes 0 rows.
- Never put orature/cultural data or PII in Sheets without explicit PO approval.

## Inputs needed from the PO

Per sheet (S1, S2, …): URL, purpose, exact tab names, direction, frequency, key column, owner,
PII class, plus header row + 3 redacted sample rows pasted in chat.
Also: Google account type and Workspace service-account policy.
