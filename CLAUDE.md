# CLAUDE.md (repo root)

This repo = `bot3tts/` (the Dangme app) + `platform-ops/` (the agent operating contract).

Before any work, read and follow, in this order:
1. `platform-ops/AGENTS.md` — operating contract (roles, phase gates, hard rules)
2. `platform-ops/AGENT_TOOLING.md` — session start, work loop, which tool/CLI to use, guardrails
3. `platform-ops/ARCHITECTURE.md` — how the system works today vs the target
4. `platform-ops/SCALE_PLAN.md` — 10k+ user target, scale rules, PO action checklist
5. `platform-ops/STACK.md` — approved tools (do not substitute without PO approval)

Non-negotiables (details in AGENT_TOOLING.md §6):
- Never commit secrets: `.env*` and `*githubtoken*` are gitignored; keep it that way.
- Large model files (`*.pt`) go through Git LFS.
- Verify before claiming done (type-check/build/tests per AGENT_TOOLING.md §3), then review with the CodeRabbit CLI.
- Direct pushes to `main` and production deploys only when the PO says so in chat.
