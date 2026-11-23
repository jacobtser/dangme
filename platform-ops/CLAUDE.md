# CLAUDE.md

Claude Code loads this file automatically. All agent rules live in AGENTS.md so every agent tool shares one contract.

@AGENTS.md

Before acting each session:
1. Read `BRIEF.md` (full PO brief) and `PHASES.md` (what each phase requires).
2. Read `OWNER_INPUTS.md` and list any remaining `<<FILL: ...>>` items that block the current phase.
3. Read `PHASE_LOG.md` to find the current phase and its gate status.
4. If no phase has been started by the PO, do not produce setup commands. Only the current phase's next step.
