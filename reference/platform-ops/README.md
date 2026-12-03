# platform-ops

Context pack for the AI agent that will set up infrastructure and tooling for the platform.
Lives **outside** the application repo on purpose. Nothing here is product code.

| File | Purpose | Who edits |
|---|---|---|
| `BRIEF.md` | Full original brief, verbatim — highest authority | PO only |
| `AGENTS.md` | Agent operating contract (summary of the brief + boundaries) | PO / agent on request |
| `CLAUDE.md` | Auto-loaded by Claude Code; imports AGENTS.md | — |
| `PHASES.md` | Phase-by-phase task map + acceptance checklist | agent on request |
| `OWNER_INPUTS.md` | All PO answers (`<<FILL: ...>>` blanks) | **PO** |
| `STACK.md` | Approved stack + repo conflicts | agent |
| `INTEGRATION_REGISTER.md` | Repos, envs, services, sheets, credential locations | agent |
| `PHASE_LOG.md` | Gate status and verified outputs | agent |
| `SCALE_PLAN.md` | 10k-user scale rules, work order, PO action checklist | agent / PO |
| `ARCHITECTURE.md` | Current vs target system, migration path | agent |
| `AGENT_TOOLING.md` | Agent work loop, tools/CLIs per task, guardrails | agent |

Later phases add: `SETUP.md`, `GITHUB.md`, `DEPLOYMENT.md`, `GOOGLE_SHEETS.md`, `CODE_REVIEW.md`,
`DATABASE.md`, `LOCALIZATION.md`, `AI_PIPELINE.md`, `SECURITY.md`, `artifacts/`, `scripts/phaseN/`.

To use with another agent tool (Codex, Aider, Qodo, Cursor): point it at `AGENTS.md` and open this folder as the workspace.
