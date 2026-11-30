# PHASE_LOG.md

The agent updates this file after every gate. The PO only types "approved" in chat.

| Phase | Name | Package table posted | PO approved | Commands posted | Output verified | Verify script | Rollback script | Notes |
|---|---|---|---|---|---|---|---|---|
| 0 | Stack + integration register | n/a | implicit (PO: "set everything up", 2026-11-24) | n/a | n/a | n/a | n/a | STACK.md, INTEGRATION_REGISTER.md drafted 2026-11-23 |
| 1 | Local baseline | — | — | — | — | — | — | |
| 2 | Database + cache | — | PO 2026-11-24 | agent ran | ✅ Neon dev + pgvector + Alembic; staging DB created 2026-11-25 | ✅ `scripts/phase2/verify.ps1` | — | Redis dev exists; staging runs eager until a paid worker |
| 3 | Frontend | — | PO 2026-11-24 | agent ran | ✅ lint/typecheck/unit/build + Playwright E2E | ✅ E2E in CI | — | Next 16, next-intl, TanStack Query, Zod, Playwright. Storybook/shadcn pending UI work |
| 4 | Backend + workers | — | PO 2026-11-24 | agent ran | ✅ health + job round trip (local + staging) | ✅ phase8 verify | — | FastAPI, SQLAlchemy 2, Alembic, Celery (eager: no paid worker) |
| 5 | AI/ML/NLP | — | — | — | — | — | — | Blocked on C8/C9/commercial/budget |
| 6 | Review + security | — | — | — | ✅ configs verified in CI | ✅ PR #16: CodeQL, Secret scan, commits, build | — | Branch protection/GitHub secret scanning/CodeRabbit install need PO; legacy Android APK workflow fails on `main` (pre-existing) |
| 7 | Integrations | — | — | — | — | — | — | Blocked on sheet URLs/tabs/headers |
| 8 | Deployment | — | PO 2026-11-25 | agent ran | ✅ staging live (API + web + DB); PR #16 merged | ✅ `scripts/phase8/verify.ps1` | ✅ `scripts/phase8/rollback.ps1` | Production, custom domain, worker, auth pending; Render staging/legacy track `main` |
| 9 | Verification | — | PO 2026-11-25 ("go") | agent ran | ✅ live smoke script written and run 2026-11-25 | ✅ `scripts/phase9/verify.ps1` | — | Covers staging API/DB/job/web plus legacy API/web. Restore drill still pending |

## Deliverables tracker
| Deliverable | Phase created | Status |
|---|---|---|
| STACK.md | 0 | draft (PO approval pending) |
| INTEGRATION_REGISTER.md | 0 | draft (PO approval pending) |
| SETUP.md | 1 | ✅ written 2026-11-25 |
| DATABASE.md | 2 | ✅ written 2026-11-25 |
| LOCALIZATION.md | 3 | ✅ written 2026-11-25 |
| AI_PIPELINE.md | 5 | ✅ written (status: not started) |
| CODE_REVIEW.md, SECURITY.md, GITHUB.md | 6 | ✅ written 2026-11-25 |
| GOOGLE_SHEETS.md | 7 | ✅ written (status: not started) |
| DEPLOYMENT.md | 8 | ✅ written 2026-11-25 |
| PRODUCTION_RUNBOOK.md | 8–9 | ✅ written 2026-11-25 (release, rollback, incident, production bring-up) |
| artifacts/ (.coderabbit.yaml, CI workflow, codeql, dependabot) | 6–8 | ✅ in repo; Dependabot scoped to the new stack 2026-11-25 |
| scripts/phaseN/verify + rollback | 2, 8, 9 | ✅ phase 2 verify; phase 8 verify + rollback; phase 9 live smoke; others pending |

## Verified output log
(Agent appends: date · phase · command · expected · observed · pass/fail)
2026-11-24 · 2 · `alembic upgrade head` on Neon dev/dangme · revision 14c1594ceb95 · applied · pass
2026-11-24 · 4 · `GET /health/db` · status ok, pgvector true · as expected · pass
2026-11-24 · 4 · `POST /jobs/ping` twice, same Idempotency-Key · one job, succeeded · as expected · pass
2026-11-24 · 3 · `pnpm build` + `GET :3200/en` · page shows "Online (local, v0.1.0)" · as expected · pass
2026-11-25 · 3 · `pnpm --filter @dangme/web test:e2e` (Chromium) · 2 tests pass · as expected · pass
2026-11-25 · 8 · `scripts/phase8/verify.ps1` · API staging, pgvector, idempotent job, web 200 · as expected · pass
2026-11-25 · 8 · production web `https://dangme-web.vercel.app/en` + BFF ping · "Online (staging, v0.1.0)", job succeeded · as expected · pass
2026-11-25 · 6 · PR #16 checks: `api`, `web`, `e2e`, `commits`, legacy `backend`/`frontend`, CodeQL, Secret scan · all success on `cf65898` · as expected · pass
2026-11-25 · 2 · `scripts/phase2/verify.ps1` on `dangme_staging` · revision `14c1594ceb95`, pgvector 0.8.7 · as expected · pass
2026-11-25 · 8 · PR #16 squash-merge + `main` push · `main` CI, CodeQL, Secret scan green; web/legacy/API 200 · as expected · pass
2026-11-25 · 8 · Vercel `dangme-kanelo` production branch → `production`; push to `main` · preview only, no production promotion · as expected · pass
2026-11-25 · 9 · `scripts/phase9/verify.ps1` · staging API/DB/idempotent job/web + legacy API/web all healthy · as expected · pass
2026-11-29 · 9 · legacy V2 release `07e14a5` (production branch + Render `dep-dc5oboui0phs73egret0`) · Vercel production Ready, Render live, `scripts/phase9/verify.ps1` 6/6 PASS, `/api/translate/models` returns `default`, `v2-en2dag`, `v2-dag2en`, `/health` reports `v2_models` · as expected · pass
2026-11-29 · 9 · legacy PR #61 release `2d642a2` (production branch + Vercel `dangme-kanelo-obgd7f16e-jacob-tsers-projects.vercel.app` + Render `dep-dc6a9qvf3r2c739egb3g`) · Vercel production READY at commit `2d642a2`, Render build/deploy succeeded, `scripts/phase9/verify.ps1` 6/6 PASS, `/health` healthy with `v2_models`, `/api/translate/models` returns all three IDs, deployed `/translate` JS bundle contains the Default chunk path, owner browser retry of the long Default passage had no 502; PR #60 held open · as expected · pass
2026-11-29 · 9 · legacy combined release `38fc126` (PR #61 + PR #60; production branch + Vercel `dangme-kanelo-pf7ttjy0w-jacob-tsers-projects.vercel.app` + Render `dep-dc6b2e0u01pc73bq5ub0`) · Vercel production READY at `38fc126`, Render live at the same commit, `scripts/phase9/verify.ps1` 6/6 PASS, `/health` healthy with `v2_models`, `/api/translate/models` returns all three IDs, live home copy "Free for learners and classrooms" with old stats gone, live terms shows tightened wording; stale PR #47 untouched · as expected · pass
