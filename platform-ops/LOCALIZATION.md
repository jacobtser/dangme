# LOCALIZATION.md — English + Dangme

Last updated: 2026-11-25

## Locales

| Locale | File | Status |
|---|---|---|
| English (`en`) | `apps/web/messages/en.json` | source of truth |
| Dangme (`ada`) | `apps/web/messages/ada.json` | only PO-approved strings; missing keys fall back to English |

Target language: **Dangme, ISO 639-3 `ada`**, Latin script, existing app orthography.
Dialect/variant: **not answered** (`OWNER_INPUTS.md` → `LANGUAGE_VARIANT`).

## Rules

- No hardcoded copy in components; use next-intl + ICU messages.
- Never invent or machine-translate Dangme into `ada.json`. MT output is draft-only and must be
  approved by the PO (`STRING_APPROVER`, default PO).
- Glossary format: `key,en,target,context,status` (`apps/web/messages/glossary.csv`).
- `status` values: `draft`, `approved`, `rejected`.
- New keys go into `en.json` first; `ada.json` follows only after approval.
- Locale routing lives in `apps/web/src/proxy.ts` (Next 16 renamed `middleware.ts`).

## Open inputs

- `LANGUAGE_VARIANT`
- `STRING_APPROVER`
