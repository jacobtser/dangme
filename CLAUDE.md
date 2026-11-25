# CLAUDE.md (repo root)

All agent rules and the current project state live in AGENTS.md so every agent tool shares one source.

@AGENTS.md

This repo = `apps/` + `packages/` (new stack) + `bot3tts/` (frozen legacy app) + `platform-ops/`
(planning and operating contract).

Before any work, read and follow, in this order:
1. `AGENTS.md` (repo root) — live state, decisions, commands, architecture rules
2. `platform-ops/AGENTS.md` — operating contract (roles, phase gates, hard rules)
3. `platform-ops/AGENT_TOOLING.md` — session start, work loop, which tool/CLI to use, guardrails
4. `platform-ops/ARCHITECTURE.md` — how the system works today vs the target
5. `platform-ops/SCALE_PLAN.md` — 10k+ user target, scale rules, PO action checklist
6. `platform-ops/STACK.md` — approved tools (do not substitute without PO approval)

Non-negotiables (details in AGENT_TOOLING.md §6):
- Never commit secrets: `.env*` and `*githubtoken*` are gitignored; keep it that way.
- Large model files (`*.pt`) go through Git LFS.
- Verify before claiming done (type-check/build/tests per AGENT_TOOLING.md §3), then review with the CodeRabbit CLI.
- Direct pushes to `main` and production deploys only when the PO says so in chat.

After every change: update AGENTS.md §1 (current state), §7 (open items) and §8 (change log).
