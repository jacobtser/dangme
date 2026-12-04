# PHASES.md — What the agent will be asked to do, phase by phase

Derived from `BRIEF.md`. Each phase runs the same gate loop:
**package table → PO "approved" → commands (Win/macOS/Linux or Docker) → PO runs + pastes output → agent verifies → log in `PHASE_LOG.md` → next phase.**

Every phase also ships `scripts/phaseN/verify.{ps1,sh}` and `scripts/phaseN/rollback.{ps1,sh}`.
Repo-bound files go in `artifacts/<path-in-repo>`; the PO copies them in.

| # | Phase | PO inputs required first | Tools covered | Agent produces | Done when |
|---|---|---|---|---|---|
| 0 | Stack + integration register | none (asks ≤5 blocking questions) | all (inventory only) | `STACK.md`, `INTEGRATION_REGISTER.md`, conflict list | PO approves both files |
| 1 | Local baseline | OS of each laptop, roles (frontend / backend / ML / content) | Git, GitHub CLI, VS Code, Docker, fnm, uv, pnpm, Doppler CLI | `SETUP.md` (per role, per OS), Codespaces fallback (`artifacts/.devcontainer/`) | version checks pasted and match pinned versions on every OS used |
| 2 | Database + cache | region, SQLite migration decision (C2) | Postgres 16 + pgvector, Redis 7, DBeaver, Alembic, backup tooling | `DATABASE.md`, `artifacts/docker-compose.yml`, roles SQL (app, migrator, read-only), backup + restore drill script | `CREATE EXTENSION vector` works; dump → R2-equivalent → restore verified |
| 3 | Frontend | UI locales, language/variant/script, Chromatic decision | Next.js, TS, Tailwind, shadcn/ui, Radix, Style Dictionary, Storybook, TanStack Query, RHF, Zod, next-intl, Motion, Lucide, Phaser, Howler, ESLint, Prettier, Stylelint, Vitest, Playwright, Chromatic, Lighthouse CI, axe-core | `LOCALIZATION.md`, lint/format/test configs, Lighthouse budgets, glossary template | lint, typecheck, unit, E2E smoke, build pass locally |
| 4 | Backend + workers | backend migration path (C1), Firebase decision (C6) | FastAPI, Pydantic, SQLAlchemy 2.0, Alembic, Celery, Redis, Ruff, mypy, pytest, Directus, MDX | backend config set, OpenAPI → TS client generation step, Celery queue layout, idempotency/retry/audit spec | API health + worker ping + migration up/down-forward check pass |
| 5 | AI/ML/NLP | commercial vs non-commercial, budget, LLM/TTS decisions (C8, C9), GPU availability | PyTorch, Transformers, spaCy, sentence-transformers, faster-whisper, Piper, ElevenLabs, DeepL, Google Translation, Argos, NLLB-200 (eval only), Ollama, Anthropic, OpenAI, pgvector, LlamaIndex, MLflow, Langfuse, promptfoo, JupyterLab, Zotero, OpenAlex | `AI_PIPELINE.md` (model register: ID, revision, checksum, license), promptfoo eval config per language, token budgets, language-support check for MT engines | every adopted model has license + checksum recorded; eval runs on held-out set |
| 6 | Review + security | repo URL, visibility, owners, prod approvers | GitHub Actions, CodeRabbit, CodeQL, Dependabot, secret scanning, commitlint, (SonarQube optional) | `CODE_REVIEW.md`, `SECURITY.md`, `GITHUB.md`, `artifacts/.coderabbit.yaml`, `artifacts/.github/workflows/ci.yml`, `codeql.yml`, `dependabot.yml`, commitlint config, PR template with >400-line justification | test PR shows all 6 required checks + CodeRabbit; direct push to `main` is rejected |
| 7 | Integrations | sheet URLs, tabs, headers + 3 redacted rows, Workspace SA policy | GitHub environments/secrets, Google Cloud project, Sheets API, service account, gspread, google-auth, (Apps Script optional) | `GOOGLE_SHEETS.md` (per-sheet schema, key, validation, error path, schedule), `sync_runs` spec, environment + secret matrix | dry-run sync against a **copy** of each sheet is idempotent (2nd run writes 0 rows) and logged |
| 8 | Deployment | budget, region, domain | Vercel, Render, Neon, Upstash, R2, Clerk, Sentry, Doppler, PostHog, Resend | `DEPLOYMENT.md` (branch model, release, migration step, rollback), `artifacts/.env.example`, release workflow | merge to `main` → staging deploy; tag `vX.Y.Z` → approved prod deploy; rollback to previous tag tested |
| 9 | Verification | none | all | verification report, Docusaurus docs site plan | smoke tests, restore drill, review dry run, sheet sync dry run all pass and are logged |

## Acceptance criteria (checked at Phase 9)
- [ ] Commands work on Windows, macOS, and Linux, or have a Docker path.
- [ ] No application repository changes made by the agent.
- [ ] Every tool has a named purpose and owner.
- [ ] Code review and database policies are enforced by settings/CI, not just written down.
- [ ] A merge to `main` builds, tests, and deploys with a recorded release.
- [ ] Rollback to the previous tag is tested.
- [ ] Each registered sheet has schema, direction, key, schedule, owner, error path.
- [ ] Sheet sync is idempotent, logged, credential-safe.
- [ ] No PII or regulated data in Sheets without approval.
- [ ] Licenses and costs are documented.
