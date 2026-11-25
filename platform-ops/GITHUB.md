# GITHUB.md — repository settings and access

Last updated: 2026-11-25

## Repository

| Item | Value |
|---|---|
| URL | https://github.com/jacobtser/dangme |
| Visibility | private |
| Default branch | `main` |
| Working branch | `feat/foundation` (pushed; PR not opened yet) |
| Squash merge | required by policy |

## Rules to enforce (admin UI / API)

| Setting | Target |
|---|---|
| Branch protection on `main` | require PR, 1 human approval, CodeRabbit, green `api` + `web` + `e2e` + `commits` + CodeQL; no force push; no direct push |
| Secret scanning + push protection | enabled |
| Dependabot alerts | enabled (config in `.github/dependabot.yml`) |
| CodeQL | enabled (`.github/workflows/codeql.yml`) |
| CodeRabbit | GitHub app installed for the repo (`.coderabbit.yaml`) |
| Environments | `staging`, `production` (production requires manual approval) |
| Required reviewers | PO + named approvers (OWNER_INPUTS `PROD_APPROVERS`) |

## Current blockers

- The agent host has no authenticated GitHub CLI/API token. `git push` works through the stored
  credential, but opening PRs, editing branch protection, enabling secret scanning, and installing
  CodeRabbit need either `gh auth login` on this machine or the PO doing it in the GitHub UI.
- CI has not run yet for the same reason: `.github/workflows/ci.yml` triggers on PRs and pushes to
  `main` only.

## Secrets

Never commit tokens. Deployment credentials live in Render/Vercel today; Doppler is the target.
