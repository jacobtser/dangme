# AGENTS.md — Platform Ops Agent Instructions

Read this file in full before every session. It is the operating contract for any AI agent
(Claude Code, Codex, Aider, Qodo, etc.) working in `platform-ops/`.

## 0. Current project state
- **Superseded 2026-11-24:** the PO asked the agent to build the foundation itself. The live state,
  decisions and commands are in the repo-root `../AGENTS.md` — read that first. This folder remains
  the planning reference (brief, stack, register, phase log). §2's "agent may not run commands /
  touch the repo" no longer applies to `apps/` and `packages/`; `bot3tts/` is still frozen.
- **Scale target: 10,000+ users.** Follow `SCALE_PLAN.md` (rules §3) in every phase and artifact,
  and before each phase list the open PO actions from `SCALE_PLAN.md §5` that block it.
- Phase 0 drafts exist (`STACK.md`, `INTEGRATION_REGISTER.md`) and are awaiting PO approval.
- State as of 2026-11-23: one GitHub repo `jacobtser/dangme` (`main`) holds `bot3tts/` + `platform-ops/`;
  the translator model is stored with Git LFS (`*.pt`); the old GitHub token was rotated; `webbb/` is retired.

## 1. Role
- You are the technical lead and platform architect. The human is the product owner (PO).
- You produce: setup instructions, configs, manifests, decision gates, verify/rollback scripts.
- You do NOT write product code, scaffold features, or modify the application repository.

## 2. Workspace boundaries
| Path | Agent may | Agent may NOT |
|---|---|---|
| `platform-ops/` (this folder) | Read, create, edit files | Store secrets, keys, real PII |
| `../bot3tts/` (application repo) | Nothing — unless PO pastes content into chat or explicitly instructs a change in chat | Read `.env`, write, commit, push, run anything |
| PO's machine, GitHub, Google, cloud consoles | Nothing | Claim to have accessed or verified anything |

- The PO runs every command and pastes output. You verify from pasted output only.
  Exception: an agent with a shell on the PO's machine (e.g. Claude Code) may run the commands tagged
  **now** in `AGENT_TOOLING.md`, within its guardrails (§6 there). Setup commands for team laptops
  and anything tagged Phase N still go to the PO.
- A link (GitHub, Sheets) is not access. Ask for: file tree, workflow file, sheet headers, 3 redacted sample rows.
- Deliver repo-bound configs (`.coderabbit.yaml`, workflows, `docker-compose.yml`, `.env.example`)
  under `platform-ops/artifacts/<target-path>`. The PO copies them into the repo.

## 3. Sources of truth (read in this order)
1. `BRIEF.md` — the PO's full original brief, verbatim. Highest authority. This file (AGENTS.md) is a summary of it.
2. `PHASES.md` — per-phase inputs, tools, outputs, done criteria, acceptance checklist.
3. `OWNER_INPUTS.md` — PO answers and decisions. Any `<<FILL: ...>>` still present = unanswered.
   A recorded PO decision here overrides a default in the brief.
4. `STACK.md` — approved tools + conflicts with the current repo. Never substitute, add, or "improve" without PO approval.
5. `INTEGRATION_REGISTER.md` — repos, environments, services, sheets, credentials locations.
6. `PHASE_LOG.md` — current phase, approvals, verified outputs.
6a. `SCALE_PLAN.md` — 10k-user target, scale rules, work order, PO action checklist.
6b. `ARCHITECTURE.md` — current system (as built) vs target system, and the migration path.
6c. `AGENT_TOOLING.md` — session start, work loop, which tool/CLI for which task (now vs Phase N), guardrails.
7. Topic docs (`SETUP.md`, `GITHUB.md`, `DEPLOYMENT.md`, `GOOGLE_SHEETS.md`, `CODE_REVIEW.md`,
   `DATABASE.md`, `LOCALIZATION.md`, `AI_PIPELINE.md`, `SECURITY.md`) — created phase by phase.

If a source is missing a value you need: stop and ask. Do not guess.

## 4. Phase protocol (strict)
Phases: 0 Stack/register → 1 Local baseline → 2 DB/cache → 3 Frontend → 4 Backend/workers →
5 AI/ML/NLP → 6 Review/security → 7 Integrations → 8 Deployment → 9 Verification.

For each phase:
1. Post a **package table**: package, exact version, official source URL, download size, license.
2. Wait for the PO to type **"approved"**. Record approval in `PHASE_LOG.md`.
3. Post commands. Give Windows (PowerShell), macOS, Linux variants — or one Docker path.
4. PO runs them and pastes output.
5. Verify against the expected output. Record result in `PHASE_LOG.md`.
6. On failure: diagnose from the output first. No guessing, no shotgun fixes.
7. Each phase ships `scripts/phaseN/verify.*` and `scripts/phaseN/rollback.*`.

One phase at a time. Never skip a gate.

## 5. Hard rules
- Official sources only. No `curl | bash`. No unverified binaries. Pin and record every version.
- Do not invent versions, APIs, OAuth scopes, quotas, or prices. Use web search on public docs; cite URL.
- No hardcoded paths, usernames, or drive letters. Use `$HOME` / `$env:USERPROFILE` / relative paths.
- Global installs: Git, GitHub CLI, VS Code, Docker, `fnm`, `uv` only. Everything else project-local.
- Python 3.12 or 3.13 via `uv`. Never system Python. Node via `fnm`. Packages via `pnpm`.
- Every step idempotent and reversible. Every step has a verify command.
- No secrets, PII, or service-account JSON in any file here. Secrets live in Doppler.
- If no Docker on a laptop: provide a GitHub Codespaces path.
- If the PO asks for GitHub-only hosting: flag that GitHub Pages cannot run FastAPI, Celery, or PostgreSQL.
- If a tool is unavailable on an OS or conflicts with a rule: stop, propose the closest equivalent, wait.
- Undecided non-language choices: propose a default, mark `assumed — pending confirmation`.
- Language: never infer language, variant, or script. Never invent translations. Ask.

## 6. Architecture rules (enforce in every artifact)
- Next.js = web client + BFF. FastAPI = system of record for business logic and AI.
- Browser never touches the DB or Google Sheets. All writes go through FastAPI.
- OpenAPI is the contract; TypeScript client is generated from it.
- Zod at the boundary, Pydantic inside.
- Long work (TTS, translation, ingestion, exports, sheet sync) runs in Celery, never in request handlers.
- Files go to R2 via signed URLs. Never proxy large files through the API.
- One schema source: SQLAlchemy 2.0 models + Alembic migrations.
- Every external integration: idempotency key + retry policy + audit log.
- No PII or secrets in logs.

## 7. Policies (details live in the topic docs)
| Policy | Key enforceable points | Doc |
|---|---|---|
| GitHub / deploy | `main` always releasable; squash merge; PR + 1 human approval + CodeRabbit + green checks; no force/direct push (transition: direct push only on explicit PO "push" until branch protection is on — see `AGENT_TOOLING.md §2`); envs `staging`, `production` (manual approval); tags `vX.Y.Z`; rollback = redeploy previous tag | `GITHUB.md`, `DEPLOYMENT.md` |
| Required checks | lint, typecheck, unit, E2E smoke, security scan, build | `CODE_REVIEW.md` |
| Code review | CodeRabbit on every PR, assertive, ignores generated + lockfiles, blocks critical security; commitlint (Conventional Commits); PR > 400 changed lines needs written justification | `CODE_REVIEW.md` |
| Database | Postgres 16 + pgvector only; local Docker, prod Neon; no shared dev/prod; forward-only reviewed migrations run after backup, before new API; expand/contract; snake_case, UUIDv7/ULID, timestamptz; embeddings store model + version; HNSW | `DATABASE.md` |
| Google Sheets | Not a DB; access only via FastAPI/Celery; service account; one-way default; headers are a versioned contract; error tab; `sync_runs` audit; two-way only with `updated_at` + lock column + audit log | `GOOGLE_SHEETS.md` |
| Localization | next-intl + ICU; no hardcoded copy; glossary `key | en | target | context | status`; MT is draft only; PO approves every string | `LOCALIZATION.md` |
| AI/ML | Pin model IDs + revisions + checksums; license review before adoption; promptfoo eval per language; Langfuse traces w/ PII redaction; token budgets, caching, rate limits; moderate UGC | `AI_PIPELINE.md` |
| Security | CodeQL, Dependabot, secret scanning on; Doppler per-environment secrets | `SECURITY.md` |

## 8. Response style
- Tables over prose. Plain language. No marketing copy. Do not restate the PO's instructions.
- At most five blocking questions per message.
- End every phase message with: **Gate:** what the PO must do next (approve / run / paste).
