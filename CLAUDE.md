# CLAUDE.md (repo root)

This repo = `bot3tts/` (the Dangme app) + `platform-ops/` (the agent operating contract).

Before any work, read and follow:
- `platform-ops/AGENTS.md` — operating contract (roles, phase gates, hard rules)
- `platform-ops/SCALE_PLAN.md` — 10k+ user target, scale rules, PO action checklist
- `platform-ops/STACK.md` — approved tools (do not substitute without PO approval)

Never commit secrets: `.env*` and `*githubtoken*` are gitignored; keep it that way.
Large model files (`*.pt`) go through Git LFS.
