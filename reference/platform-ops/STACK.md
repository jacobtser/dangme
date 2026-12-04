# STACK.md — Approved Stack

Status: **Phase 0 draft — awaiting PO approval.** Last updated: 2026-11-23.

- Authoritative. Agents may not substitute, add, or remove tools without PO approval.
- **Owner**: every row defaults to `PO`, marked `assumed — pending confirmation` until `OWNER_INPUTS.md §6` is filled.
- **Version**: pinned at the phase gate, then recorded here. Blank = not yet pinned.
- **License**: as known at drafting; re-verified from the official repo at each phase gate. `verify` = must check before adoption.
- **Cost tier**: as stated by PO. Exact prices are not recorded until verified on the vendor's pricing page.

## 1. Source control, review, quality
| Capability | Tool | Purpose | Hosting | Cost tier | License | Phase | Version | Owner |
|---|---|---|---|---|---|---|---|---|
| Source control + CI | GitHub + GitHub Actions | Repos, PRs, CI/CD | Cloud | Free tier | Proprietary SaaS | 1, 6 | — | PO (assumed) |
| AI code review | CodeRabbit | PR summary, line comments, risk flags | GitHub app | Paid; free for OSS | Proprietary SaaS | 6 | — | PO (assumed) |
| SAST | CodeQL | Static security scan | GitHub | Free on public repos; private needs GitHub Code Security (verify) | GitHub terms | 6 | — | PO (assumed) |
| Dependency updates | Dependabot | Security + version PRs | GitHub | Free | GitHub terms | 6 | — | PO (assumed) |
| Secret scanning | GitHub secret scanning | Leaked credentials | GitHub | Free on public; private needs GitHub Secret Protection (verify) | GitHub terms | 6 | — | PO (assumed) |
| Quality gate (optional) | SonarQube Cloud | Coverage, maintainability | Cloud | Free public | Proprietary SaaS | Deferred until >3 engineers or coverage gate | — | — |
| Lint/format JS/TS | ESLint, Prettier | Lint, format | Local + CI | Free | MIT | 3 | — | PO (assumed) |
| Lint CSS | Stylelint | CSS lint | Local + CI | Free | MIT | 3 | — | PO (assumed) |
| Lint/type Python | Ruff, mypy | Lint, format, typecheck | Local + CI | Free | MIT | 4 | — | PO (assumed) |
| Unit tests | Vitest, pytest | JS + Python unit/API | Local + CI | Free | MIT | 3, 4 | — | PO (assumed) |
| E2E | Playwright | E2E smoke | Local + CI | Free | Apache-2.0 | 3 | — | PO (assumed) |
| Visual review | Chromatic | Storybook UI diffs | Cloud | Paid | Proprietary SaaS | 3 | — | PO (assumed) |
| Perf / a11y | Lighthouse CI, axe-core | Budgets, WCAG 2.2 AA | CI | Free | Apache-2.0 / MPL-2.0 | 3 | — | PO (assumed) |
| Commit lint | commitlint | Conventional Commits | Local + CI | Free | MIT | 6 | — | PO (assumed) |

## 2. Frontend
| Capability | Tool | Purpose | Hosting | Cost tier | License | Phase | Version | Owner |
|---|---|---|---|---|---|---|---|---|
| Framework | Next.js + TypeScript | Web app + BFF | Vercel | Free tier → paid | MIT / Apache-2.0 | 3 | — | PO (assumed) |
| UI system | Tailwind CSS + shadcn/ui + Radix | Design system | Bundled | Free | MIT | 3 | — | PO (assumed) |
| Design tokens | Style Dictionary | Themeable tokens | Local + CI | Free | Apache-2.0 | 3 | — | PO (assumed) |
| Component docs | Storybook | Component docs/review | Local + Chromatic | Free | MIT | 3 | — | PO (assumed) |
| Data/forms | TanStack Query, React Hook Form, Zod | Server state, forms, validation | Bundled | Free | MIT | 3 | — | PO (assumed) |
| i18n | next-intl + ICU | Localization | Bundled | Free | MIT | 3 | — | PO (assumed) |
| Motion / icons | Motion, Lucide | Interaction, icons | Bundled | Free | MIT / ISC | 3 | — | PO (assumed) |
| Package manager | pnpm (via fnm Node) | JS deps | Local + CI | Free | MIT | 1 | — | PO (assumed) |

## 3. Backend, data, services
| Capability | Tool | Purpose | Hosting | Cost tier | License | Phase | Version | Owner |
|---|---|---|---|---|---|---|---|---|
| API | FastAPI + Pydantic | Product API + AI services | Render | Free tier → paid | MIT | 4 | — | PO (assumed) |
| ORM / migrations | SQLAlchemy 2.0 + Alembic | Schema + migrations | Bundled | Free | MIT | 4 | — | PO (assumed) |
| Primary DB | PostgreSQL 16 + pgvector | Relational + embeddings | Docker local / Neon prod | Free tier → paid | PostgreSQL License | 2, 8 | 16.x | PO (assumed) |
| DB GUI | DBeaver Community | Inspection, queries | Local | Free | Apache-2.0 | 2 | — | PO (assumed) |
| Cache / queue | Redis 7 + Celery | Jobs, rate limits | Docker / Upstash | Free tier → paid | Redis: **verify** (license changed across 7.x minors) / Celery BSD-3 | 2, 4 | — | PO (assumed) |
| Object storage | Cloudflare R2 | Audio, images, exports, backups | Cloud | Free tier → paid | Proprietary SaaS | 8 | — | PO (assumed) |
| Auth | Clerk | Sign-in, orgs, JWT | Cloud | Free tier → paid | Proprietary SaaS | 8 | — | PO (assumed) |
| Email | Resend | Transactional email | Cloud | Free tier → paid | Proprietary SaaS | 8 | — | PO (assumed) |
| Sheets exchange | Google Sheets API (`gspread`, `google-auth`) | Registered-sheet import/export | Google Cloud | Free within quota | MIT / Apache-2.0 | 7 | — | PO (assumed) |
| Payments (optional) | Stripe | Subscriptions | Cloud | Per-transaction | Proprietary SaaS | Deferred | — | — |
| Realtime (optional) | Ably | Live community/game events | Cloud | Free tier → paid | Proprietary SaaS | Deferred | — | — |
| Sheet automation (optional) | Google Apps Script | Sheet-side triggers/webhooks | Google | Free within quota | Google terms | Deferred | — | — |

## 4. AI / ML / NLP
| Capability | Tool | Purpose | Hosting | Cost tier | License | Phase | Version | Owner |
|---|---|---|---|---|---|---|---|---|
| ML framework | PyTorch + HF Transformers | Models, fine-tuning | Local / GPU | Free (compute extra) | BSD-3 / Apache-2.0 | 5 | — | PO (assumed) |
| NLP | spaCy + sentence-transformers | Pipelines, embeddings | Local | Free | MIT / Apache-2.0 | 5 | — | PO (assumed) |
| STT | faster-whisper | Transcription | Local / GPU | Free | MIT | 5 | — | PO (assumed) |
| TTS baseline | Piper | Permissive baseline voices | Local | Free | **verify** — engine license differs by repo/version; each voice model has its own license | 5 | — | PO (assumed) |
| TTS premium | ElevenLabs | Premium cloud voices | Cloud | Paid | Proprietary SaaS | 5 | — | PO (assumed) |
| MT quality | DeepL | Supported-language quality | Cloud | Free tier → paid | Proprietary SaaS | 5 | — | PO (assumed) |
| MT coverage | Google Cloud Translation | Language coverage | Cloud | Paid per char | Proprietary SaaS | 5 | — | PO (assumed) |
| MT offline | Argos Translate | Offline / dev | Local | Free | MIT (models vary — verify) | 5 | — | PO (assumed) |
| MT eval only | NLLB-200 | Evaluation baseline | Local | Free | CC-BY-NC-4.0 — **never in production** | 5 | — | PO (assumed) |
| Local LLM | Ollama | Offline experiments | Local | Free | MIT (models vary) | 5 | — | PO (assumed) |
| Production LLM | Anthropic + OpenAI APIs | Generation, reasoning | Cloud | Paid per token | Proprietary SaaS | 5 | — | PO (assumed) |
| Retrieval | pgvector (+ LlamaIndex optional) | RAG | DB | Free | PostgreSQL / MIT | 5 | — | PO (assumed) |
| Experiment tracking | MLflow | Metrics, artifacts | Self-host / Cloud | Free self-host | Apache-2.0 | 5 | — | PO (assumed) |
| LLM observability | Langfuse + promptfoo | Traces, evals, regressions | Cloud / CI | Free tier → paid | MIT (core) / MIT | 5 | — | PO (assumed) |
| Data versioning (optional) | DVC | Datasets | Local / R2 | Free | Apache-2.0 | Deferred | — | — |

## 5. Domain features
| Capability | Tool | Purpose | Hosting | Cost tier | License | Phase | Version | Owner |
|---|---|---|---|---|---|---|---|---|
| Games | Phaser 3 + Howler | 2D games + audio | Web | Free | MIT | 3 | — | PO (assumed) |
| 3D (optional) | Three.js / React Three Fiber | 3D scenes | Web | Free | MIT | Deferred | — | — |
| Learning content | MDX + Directus | Lessons, structured content | Git / DB | Free self-host | MDX MIT / Directus **BSL-1.1 — verify revenue threshold** | 4 | — | PO (assumed) |
| Video (optional) | Mux | Lesson video | Cloud | Paid | Proprietary SaaS | Deferred | — | — |
| Cultural content | Directus + Postgres + R2 | Provenance, consent, media | Self-host | See rows above | See rows above | 4, 7 | — | PO (assumed) |
| Research | JupyterLab + Zotero + OpenAlex | Notebooks, refs, literature | Local / Cloud | Free | BSD-3 / AGPL-3.0 (desktop use only) / OpenAlex data CC0 | 5 | — | PO (assumed) |
| Creativity | Figma + ComfyUI/Replicate + Audacity | Design, generation, audio | Local / Cloud | Mixed | Figma SaaS / ComfyUI GPL-3.0 (local tool only) / Audacity GPL | 5 | — | PO (assumed) |
| Community | Clerk + PostHog + Ably + Resend | Profiles, analytics, realtime, email | Cloud | See rows | See rows | 8 | — | PO (assumed) |

## 6. Operations
| Capability | Tool | Purpose | Hosting | Cost tier | License | Phase | Version | Owner |
|---|---|---|---|---|---|---|---|---|
| Web hosting | Vercel | Next.js | Cloud | Free (Hobby is non-commercial — verify) → Pro | Proprietary SaaS | 8 | — | PO (assumed) |
| API / workers | Render | FastAPI, Celery | Cloud | Free tier → paid | Proprietary SaaS | 8 | — | PO (assumed) |
| Errors | Sentry | Exceptions, performance | Cloud | Free tier → paid | Proprietary SaaS | 8 | — | PO (assumed) |
| Logs/uptime (optional) | Better Stack | Logs, alerts | Cloud | Free tier → paid | Proprietary SaaS | Deferred | — | — |
| Secrets | Doppler | Env + secrets | Cloud | Free tier → paid | Proprietary SaaS | 1, 8 | — | PO (assumed) |
| Analytics / flags | PostHog | Analytics, flags, replay | Cloud | Free tier → paid | Proprietary SaaS | 8 | — | PO (assumed) |
| Docs | Docusaurus | Technical docs | Cloud | Free | MIT | 9 | — | PO (assumed) |
| Tracking | GitHub Projects | Issues, roadmap | Cloud | Free | GitHub terms | 1 | — | PO (assumed) |
| Local runtime | Docker (Desktop or Engine) | Postgres, Redis, workers | Local | Docker Desktop: **verify** commercial terms by org size | Proprietary / Apache-2.0 (Engine) | 1 | — | PO (assumed) |
| Toolchains | fnm, uv, GitHub CLI, VS Code | Node, Python, GitHub, editor | Local | Free | MIT / MIT+Apache-2.0 / MIT / MIT (binaries: MS license) | 1 | — | PO (assumed) |

## 7. Conflicts found — current repo vs approved stack
Observed read-only in `bot3tts/` (no files changed, `.env` not opened). Each needs a PO decision before the phase listed.

| # | Current state (observed) | Approved stack / policy | Impact | Proposed default | Decide by |
|---|---|---|---|---|---|
| C1 | Flask + Flask-SQLAlchemy + Flask-Migrate; README says original backend is **never modified** | FastAPI is the system of record | Cannot satisfy both | Strangler: freeze Flask, new FastAPI service alongside; move endpoints one by one; retire Flask at parity — `assumed — pending confirmation` | Phase 0 (blocking Q1) |
| C2 | SQLite (`DATABASE_URI`) | Postgres 16 + pgvector only | Data migration needed | One-time SQLite → Postgres migration in Phase 2, verified by row counts | Phase 2 |
| C3 | CI uses Python 3.9; Dockerfile uses 3.11; pip, no lock | Python 3.12/3.13 via `uv`, locked | Dependency + runtime upgrade | Target 3.12 for torch/whisper compatibility — `assumed` | Phase 1 |
| C4 | `bot11-web` uses npm + `package-lock.json` | pnpm | Lockfile switch | Move to pnpm in Phase 3 | Phase 3 |
| C5 | `deploy-webbb.yml` deploys to GitHub Pages — **resolved 2026-11-23:** `webbb/` and the Pages workflow removed | Vercel (web) + Render (API) | Pages cannot run FastAPI/Celery/Postgres | Keep Pages only for the static `webbb/` site, or retire it — PO decides | Phase 8 |
| C6 | Firebase env vars present | Clerk auth, Postgres data | Two auth/data systems | Retire Firebase after Clerk migration — `assumed` | Phase 4 |
| C7 | Flask-Mail (SMTP) | Resend | Email provider switch | Resend in FastAPI only | Phase 8 |
| C8 | Chat via Groq, DeepSeek, OpenRouter | Anthropic + OpenAI only | Not approved | Stop adding; plan removal — PO decides | Phase 5 |
| C9 | TTS via `edge-tts` and `gTTS` | Piper + ElevenLabs | Both call unofficial endpoints of consumer services; licensing/ToS risk, especially if commercial | Replace with Piper baseline + ElevenLabs | Phase 5 |
| C10 | MarianMT fine-tuned model | HF Transformers (approved) | OK; needs pinned revision + checksum + license record | Keep; register in `AI_PIPELINE.md` | Phase 5 |
| C11 | **Resolved 2026-11-23:** remote `jacobtser/dangme`, `main` pushed (app + platform-ops in one repo) | GitHub is source of truth | Branch protection still to do (Phase 6) | — | done |
| C12 | **Resolved 2026-11-23:** moved to root `.github/workflows/android-apk.yml` — was `bot11-web/.github/workflows/android-apk.yml` | Workflows only run from repo-root `.github/` | That workflow never runs | Move or delete in Phase 6 | Phase 6 |
| C13 | No CodeQL, Dependabot, commitlint, CodeRabbit, branch protection | All required | Policy not enforced | Phase 6 | Phase 6 |
| C14 | `.xlsx` data files in repo; `data/orature_provenance.json` marked private | Cultural material not in Sheets without written approval | Sheets candidates need PII/cultural classification | Classify before registering any sheet | Phase 7 |
| C15 | DeepL / Google Cloud Translation support for the product's target language: **unverified** | Engine selection policy | May leave only in-house MT + Argos | Verify on official language lists in Phase 5 | Phase 5 |

## 8. Approval
| Item | Status | Date | By |
|---|---|---|---|
| Stack table §1–6 | pending | | |
| Conflict decisions §7 | pending | | |
