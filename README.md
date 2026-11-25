# Dangme

Dangme language-learning platform: web app, translation, text-to-speech, games, orature, and native keyboards.

| Folder | What it is |
|---|---|
| [`bot3tts/`](bot3tts/) | The application: Flask backend + translator model, and the Next.js web app in [`bot3tts/bot11-web/`](bot3tts/bot11-web/) (including the Android/iOS keyboards) |
| [`platform-ops/`](platform-ops/) | How the platform is set up and run: agent contract, approved stack, scale plan, phase log |

## Start here
- Running the app locally: [`bot3tts/README.md`](bot3tts/README.md)
- Architecture, stack and rules: [`platform-ops/AGENTS.md`](platform-ops/AGENTS.md), [`platform-ops/STACK.md`](platform-ops/STACK.md)
- Scaling to 10k+ users: [`platform-ops/SCALE_PLAN.md`](platform-ops/SCALE_PLAN.md)

## Repository notes
- The translator model (`*.pt`) is stored with **Git LFS** — install Git LFS before cloning.
- Never commit secrets: `.env*` and token files are gitignored, and every push is scanned (gitleaks).
- Checks on every push/PR: CI (tests + web build), CodeQL, secret scan; Dependabot keeps dependencies current; CodeRabbit reviews PRs.
