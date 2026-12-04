# Handoff scripts — PO secrets to staging

These scripts turn a dropped-off key file into platform env vars. **Every script is a dry run by
default**: it prints the keys it *would* set, never the values. Add `-Apply` to write them.

No script prints, logs, or stores a secret value. Errors report only an HTTP status code.

## Where the PO puts files

`%USERPROFILE%\.secrets\dangme\`, one value per file, single line, no quotes:

| File | Used by |
|---|---|
| `clerk_publishable_key.txt` | `apply-clerk.ps1` |
| `clerk_secret_key.txt` | `apply-clerk.ps1` |
| `neon_api_key.txt` | agent-run Neon isolation |
| `sentry_api_dsn.txt` | `apply-sentry.ps1` |
| `sentry_web_dsn.txt` | `apply-sentry.ps1` (optional) |
| `r2_staging.json`, `doppler_stg.token`, `doppler_prd.token`, `google-service-account.json` | later phases |

`scripts/gmail_oauth.py` writes `.secrets\gmail_oauth.json` in the repo root (gitignored);
`apply-gmail.ps1` reads it from there.

## Run from the repo root

```powershell
powershell -ExecutionPolicy Bypass -File scripts\handoff\check.ps1

powershell -ExecutionPolicy Bypass -File scripts\handoff\apply-gmail.ps1
powershell -ExecutionPolicy Bypass -File scripts\handoff\apply-gmail.ps1 -Apply

powershell -ExecutionPolicy Bypass -File scripts\handoff\apply-clerk.ps1
powershell -ExecutionPolicy Bypass -File scripts\handoff\apply-clerk.ps1 -Apply

powershell -ExecutionPolicy Bypass -File scripts\handoff\apply-sentry.ps1
powershell -ExecutionPolicy Bypass -File scripts\handoff\apply-sentry.ps1 -Apply
```

## Requirements

- `RENDER_API_KEY` in the **user** environment (already present on this laptop).
- Vercel CLI authenticated (`vercel whoami` → `jacobtser`).
- Service/project IDs are the staging ones in `lib.ps1`.

## After applying

| Script | Follow-up |
|---|---|
| `apply-gmail.ps1` | PO approves a manual deploy of `dangme-legacy-api`; then test register → email → sign-in |
| `apply-clerk.ps1` | Agent wires auth code, then redeploy and test two-account isolation |
| `apply-sentry.ps1` | Redeploy, fire a test error, confirm no PII in the event |

`check.ps1` reports PRESENT/MISSING only; it never reads or displays values.
