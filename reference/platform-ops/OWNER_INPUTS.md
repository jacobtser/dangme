# OWNER_INPUTS.md — the ONLY file you (the PO) need to edit

How to use:
1. Replace each `<<FILL: ...>>` value below with your answer. Keep the key name on the left.
2. Leave a value as `<<FILL: ...>>` if you don't know yet — the agent will treat it as unanswered.
3. Tell the agent "inputs updated". It copies your answers into `STACK.md` and `INTEGRATION_REGISTER.md`.
4. Never paste secrets, API keys, passwords, or service-account JSON here.

Find every unanswered item:
- Windows (PowerShell): `Select-String -Path *.md -Pattern '<<FILL:'`
- macOS / Linux: `grep -n '<<FILL:' *.md`

---

## 0. Working-mode override (PO, 2026-11-24)
The PO instructed the agent to **set up the frameworks and architecture itself** instead of the
BRIEF's "PO runs every command / approve each phase" loop. The agent now builds in `apps/` and
`packages/` and runs commands directly. `bot3tts/` stays frozen (strangler). Local DB = Neon `dev`
branch (no Docker). Current state is tracked in the repo-root `AGENTS.md`.

**Multi-user decision (PO, 2026-11-25):** more than one person will use the platform. Accounts,
sign-up/sign-in, and per-user data isolation are foundation requirements. Clerk is the planned
provider; keys are the current blocker.

## 1. Blocking decisions (Phase 0)
| Key | Your answer | Options / notes |
|---|---|---|
| BACKEND_MIGRATION | `strangler` (2026-11-24) | `strangler` (default: Flask frozen, FastAPI built beside it) / `rewrite` / `keep-flask` (requires stack change) |
| FLASK_FREEZE_RULE_STAYS | `yes` (2026-11-24) | `yes` / `no` — the README rule "original backend never modified" |
| GITHUB_PAGES_SITE | `<<FILL: GITHUB_PAGES_SITE>>` | `keep-static-only` / `retire` |

## 2. Language (never inferred — you must state it)
| Key | Your answer | Notes |
|---|---|---|
| TARGET_LANGUAGES | `Dangme (ada)` (2026-11-24) | e.g. language name + ISO 639-3 code |
| LANGUAGE_VARIANT | `<<FILL: LANGUAGE_VARIANT>>` | dialect / regional variant |
| SCRIPT_ORTHOGRAPHY | `Latin script; existing app orthography` (2026-11-24) | script, orthography standard, tone-mark policy |
| UI_LOCALES | `en`, `ada` (2026-11-24) | locales the interface ships in (e.g. `en`, …) |
| STRING_APPROVER | `<<FILL: STRING_APPROVER>>` | who approves every translated string (default: PO) |

## 3. GitHub
| Key | Your answer | Notes |
|---|---|---|
| GITHUB_REPO_URL | `https://github.com/jacobtser/dangme` | none configured locally yet |
| GITHUB_OWNER | `jacobtser` (user) | user or org |
| GITHUB_VISIBILITY | `<<FILL: GITHUB_VISIBILITY>>` | `private` / `public` — affects CodeQL, secret scanning, CodeRabbit, SonarQube cost |

Paste into chat (not here): output of `git ls-files | head -200` and the contents of `.github/workflows/*.yml`.

## 4. Business constraints
| Key | Your answer | Notes |
|---|---|---|
| COMMERCIAL | `<<FILL: COMMERCIAL>>` | `commercial` / `non-commercial` — decides model + Vercel Hobby + Docker Desktop eligibility |
| BUDGET_MONTHLY_CEILING | `<<FILL: BUDGET_MONTHLY_CEILING>>` | currency + amount for all paid services combined |
| DEPLOY_REGION | `<<FILL: DEPLOY_REGION>>` | e.g. EU / US-East / Africa-nearest; any data-residency law |
| GOOGLE_ACCOUNT_TYPE | `<<FILL: GOOGLE_ACCOUNT_TYPE>>` | `workspace` / `personal-gmail` |
| WORKSPACE_SA_POLICY | `<<FILL: WORKSPACE_SA_POLICY>>` | `allowed` / `blocked` / `unknown` (ask your Workspace admin) |

## 5. Google Sheets — copy this block once per sheet (S1, S2, …)
| Key | Your answer | Options |
|---|---|---|
| SHEET_1_URL | `<<FILL: SHEET_1_URL>>` | |
| SHEET_1_PURPOSE | `<<FILL: SHEET_1_PURPOSE>>` | content staging / research / reporting / admin / other |
| SHEET_1_TABS | `<<FILL: SHEET_1_TABS>>` | exact tab names |
| SHEET_1_DIRECTION | `<<FILL: SHEET_1_DIRECTION>>` | import / export / two-way |
| SHEET_1_FREQUENCY | `<<FILL: SHEET_1_FREQUENCY>>` | manual / hourly / daily |
| SHEET_1_KEY | `<<FILL: SHEET_1_KEY>>` | stable unique column (not row number) |
| SHEET_1_OWNER | `<<FILL: SHEET_1_OWNER>>` | name or role |
| SHEET_1_PII | `<<FILL: SHEET_1_PII>>` | none / internal / customer / regulated |

Paste into chat (not here) per tab: header row + 3 **redacted** sample rows.

## 6. Team and tool owners
| Key | Your answer | Notes |
|---|---|---|
| TEAM_SIZE | `<<FILL: TEAM_SIZE>>` | number of engineers (SonarQube triggers at >3) |
| OWNER_DEFAULT | `<<FILL: OWNER_DEFAULT>>` | default owner for every tool (default: PO) |
| OWNER_OVERRIDES | `<<FILL: OWNER_OVERRIDES>>` | e.g. `Sentry=Alex; Neon=Sam` |
| PROD_APPROVERS | `<<FILL: PROD_APPROVERS>>` | GitHub usernames allowed to approve production deploys |

## 7. Conflict decisions (from `STACK.md §7`)
| Conflict | Your decision | Default if left blank |
|---|---|---|
| C6 Firebase | `<<FILL: C6_FIREBASE>>` | retire after Clerk migration |
| C8 Groq/DeepSeek/OpenRouter | `<<FILL: C8_LLM_PROVIDERS>>` | remove; Anthropic + OpenAI only |
| C9 edge-tts / gTTS | `<<FILL: C9_TTS>>` | replace with Piper + ElevenLabs |
| C14 orature / cultural data in Sheets | `<<FILL: C14_CULTURAL_DATA>>` | never in Sheets |

## 8. Approvals (type the date when you approve)
| Item | Approved on |
|---|---|
| STACK.md | `<<FILL: APPROVED_STACK_DATE>>` |
| INTEGRATION_REGISTER.md | `<<FILL: APPROVED_REGISTER_DATE>>` |
