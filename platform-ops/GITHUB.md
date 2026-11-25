# GITHUB.md — repository settings and access

Last updated: 2026-11-25

## Repository

| Item | Value |
|---|---|
| URL | https://github.com/jacobtser/dangme |
| Visibility | private |
| Default branch | `main` |
| Working branch | `main`. Release branch `production` gates the legacy `dangme-kanelo` deploy (created 2026-11-25). Stale `feat/foundation` and `docs/post-merge-state` deleted 2026-11-25; their work is in PR #16/#29. |
| Squash merge | required by policy |

## Rules to enforce (admin UI / API)

| Setting | Target |
|---|---|
| Branch protection on `main` | require PR, 1 human approval, CodeRabbit, green `api` + `web` + `e2e` + `commits` + CodeQL; no force push; no direct push |
| Secret scanning + push protection | enabled |
| Dependabot alerts | enabled (config in `.github/dependabot.yml`; scoped to the new stack — `bot3tts/` is frozen and excluded) |
| CodeQL | enabled (`.github/workflows/codeql.yml`) |
| CodeRabbit | GitHub app installed for the repo (`.coderabbit.yaml`) |
| Environments | `staging`, `production` (production requires manual approval) |
| Required reviewers | PO + named approvers (OWNER_INPUTS `PROD_APPROVERS`) |

## Current blockers

- Branch protection is deliberately **not enabled yet**: requiring 1 human approval would block the
  sole human reviewer from merging (GitHub forbids self-approval). PO must decide the reviewer policy
  and required-check names first.
- GitHub secret scanning + push protection for a private repo need paid GitHub Secret Protection;
  the `.github/workflows/secret-scan.yml` gitleaks job is the interim control and is green.
- CodeRabbit is configured but the GitHub App must be installed through the GitHub UI by the PO.
- The legacy `Build Android APK (v1.3)` workflow fails on `main` and every branch (pre-existing,
  not part of PR #16). **Disabled manually 2026-11-25** so it stops producing red runs; re-enable
  with `PUT /repos/jacobtser/dangme/actions/workflows/428406935/enable` if an APK build is needed.
- CI runs on PRs and pushes to `main`; PR #16 merged green and `main` is green for `api`, `web`,
  `e2e`, `commits`, legacy `backend`/`frontend`, CodeQL, and Secret scan.
- Render `dangme-api-staging` and `dangme-legacy-api` now track `main`; their live deploys are
  tree-identical to `cf64310`.

## Secrets

Never commit tokens. Deployment credentials live in Render/Vercel today; Doppler is the target.
