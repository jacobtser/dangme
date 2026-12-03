# ARCHITECTURE.md — Dangme platform

Status: **current state observed from code on 2026-11-23; target state per `STACK.md` (pending PO approval) and `SCALE_PLAN.md`.**
Agents: update §2 whenever the code changes shape. Never describe the target as if it already exists.

## 1. What the product is
A Dangme ⇄ English language-learning platform: translation, text-to-speech, ~25 learning games,
study/quiz content, orature (stories with audio), a chat assistant, speech input, and
Dangme keyboards (web, Android, iOS).

## 2. Current architecture (as built)

```mermaid
flowchart LR
  U[Browser] --> N["Next.js 15 app<br/>bot3tts/bot11-web<br/>:3100"]
  U -.legacy UI.-> F
  N -- "rewrites + middleware.ts<br/>/api /static /bot11 /tts /orature /auth" --> F["Flask monolith<br/>bot3tts/app.py + routes.py<br/>:10000"]
  F --> DB[("SQLite<br/>instance/site.db")]
  F --> M["MarianMT model<br/>models_professional/best_translator.pt<br/>loaded in-process (torch)"]
  F --> FS[("Local disk<br/>static/ orature/ audio_cache/<br/>english_tts_cache/")]
  F --> EXT["External APIs<br/>Groq · DeepSeek · OpenRouter (chat, STT)<br/>edge-tts · gTTS (TTS)"]
  T["Cloudflare quick tunnel<br/>(laptop, stack.ps1)"] --> N
```

| Layer | Where | Facts |
|---|---|---|
| Web app | `bot3tts/bot11-web/` | Next.js 15.5, React 19.3, TypeScript 5.9, Tailwind 4, framer-motion. App Router: public pages in `app/` (`login`, `translate`, `leaderboard`, `privacy`, `terms`, …), product in `app/app/*` (one folder per game/feature). Shared UI in `components/`, API + data helpers in `lib/` (`lib/api.ts` is the only API client). npm + `package-lock.json`. No ESLint/Prettier/tests yet. |
| Web → API | `next.config.mjs`, `middleware.ts` | Browser only talks to Next. Next proxies `/api/*`, `/static/*`, `/bot11/*`, `/tts`, `/orature/*`, `/auth/*`, `/confirm-email/*` to Flask at `FLASK_ORIGIN` (default `http://127.0.0.1:10000`). Middleware reads `FLASK_ORIGIN` at runtime; rewrites bake it at build. |
| API | `bot3tts/app.py`, `routes.py` (265 KB, ~150 routes), `orature_routes.py`, `api_gateway.py`, `game_*.py` | Flask 3 monolith. JSON APIs under `/api/<feature>/…` and `/bot11/api/…`; also 38 legacy Jinja pages (`templates/`). Auth: Flask-Login sessions + CSRF. Email: Flask-Mail (SMTP). Rate limits: flask-limiter (in-memory). Served by gunicorn in `Dockerfile` (Python 3.11, port 10000). |
| Data | `models.py`, `instance/site.db` | SQLite via Flask-SQLAlchemy (`DATABASE_URI`). Tables: User, ActivityLog, TranslationCorrection, GameSession, GameLevelProgress, GeneralGameProgress, DailyChallengeProgress, FlashcardReview, and per-game progress tables (Time, Vocab, Number, Math, Currency). |
| Content data | `data/`, `*.json` at `bot3tts/` root, `static/`, `orature/` | Lexicons, corpora, proper-noun index, phonetics, game images, orature audio (≈235 MB). `data/orature_provenance.json` = sensitive cultural material. |
| ML | `translator/`, `inference.py`, `train.py`, `dataset.py`, `evaluate.py`, `tokenizer/` | Fine-tuned MarianMT, English → Dangme only. Weights: `models_professional/best_translator.pt` (233 MB, Git LFS). `routes.py` imports `torch` at startup ⇒ every web worker loads the model. Training code shares the repo root with the app. |
| Speech / chat | `routes.py`, `chat_routing.py` | Chat + STT through Groq (Whisper), DeepSeek, OpenRouter. TTS through edge-tts and gTTS, cached to local disk. |
| Keyboards | `bot11-web/native-keyboard/`, `keyboard-source/`, `public/keyboard/` | Android IME (Java), iOS extension (Swift), Keyman source. Suggestions: `suggestions.json` (6.7 MB) built by `scripts/build_keyboard_suggestions.py`. APKs published in `public/download/`. |
| Running it | `bot3tts/stack.ps1`, `LIVE-SERVER-NOTES.md` | Laptop runs Flask + Next + Cloudflare quick tunnel; tunnel URL changes on restart. Nothing hosted yet. |
| CI / quality | root `.github/` | CI (pytest + tsc + next build + npm audit), CodeQL (no upload; private repo), gitleaks, Dependabot, `.coderabbit.yaml`. `main` not yet protected. |

**Hard constraint in force:** `bot3tts/README.md` says the original backend (`app.py`, `routes.py`,
`game_*.py`, `models.py`, templates, static JS) is **never modified**. Until the PO answers
`FLASK_FREEZE_RULE_STAYS` in `OWNER_INPUTS.md`, treat it as binding: new backend behaviour is
added beside Flask, not inside it — except where the PO explicitly instructs a change in chat.

## 3. Target architecture (10k+ users)

```mermaid
flowchart LR
  U[Browser / keyboards] --> V["Vercel<br/>Next.js web + BFF"]
  V --> API["FastAPI<br/>(Render)"]
  V -. strangler: not-yet-migrated routes .-> FL["Flask (frozen)<br/>(Render)"]
  API --> PG[("Neon Postgres 16<br/>+ pgvector")]
  FL --> PG
  API --> R[("Upstash Redis<br/>rate limits · cache · queue")]
  API --> W["Celery workers<br/>TTS · batch translate · exports"]
  W --> R
  API --> INF["Inference service<br/>MarianMT (always on)"]
  W --> INF
  API --> R2[("Cloudflare R2 + CDN<br/>audio · images · model versions")]
  W --> R2
  U -. signed URLs .-> R2
  API --> X["Resend · Sentry · PostHog · Clerk"]
```

| Rule | Meaning for code |
|---|---|
| Next.js = UI + BFF only | No business logic or DB access in Next. Browser never calls the DB, Sheets, or paid APIs directly. |
| FastAPI = system of record | All new endpoints are FastAPI. OpenAPI is the contract; the TS client is generated from it. Zod at the edge, Pydantic inside. |
| Strangler migration | Next routes `/api/*` per feature: migrated → FastAPI, not yet → Flask. Retire Flask at parity. |
| Model isolation | Only the inference service imports `torch`/`transformers`. API/workers call it over HTTP. |
| Stateless services | State lives in Postgres / Redis / R2. No local disk, no in-process caches that matter. |
| Slow work → Celery | TTS generation, batch translation, imports/exports, Sheets sync. |
| Media → R2 | Uploaded/generated media via signed URLs; never proxied through the API. |
| One schema | SQLAlchemy 2.0 models + Alembic migrations (expand/contract). |

## 4. Migration path
| Step | From → To | Phase | Notes |
|---|---|---|---|
| 1 | SQLite → Neon Postgres | 2 | One-time copy, verified by row counts; Flask reads `DATABASE_URI`. |
| 2 | Local disk media/caches → R2 | 2, 4 | Keep URLs stable via Next rewrites. |
| 3 | In-memory limits → Upstash Redis | 2, 4 | flask-limiter storage URI first, FastAPI later. |
| 4 | npm → pnpm; add ESLint/Prettier/Vitest/Playwright | 3 | Then Next 16 / TS 7 upgrades (held Dependabot PRs). |
| 5 | Model → inference service | 4, 5 | Flask/FastAPI call it over HTTP; remove `torch` from the web image. |
| 6 | Feature by feature Flask → FastAPI | 4+ | Start with `/api/translate`, `/api/tts`, `/api/user`. |
| 7 | edge-tts/gTTS → Piper/ElevenLabs; Groq/DeepSeek/OpenRouter → Anthropic/OpenAI | 5 | PO decisions C8, C9. |
| 8 | Laptop + tunnel → Vercel + Render | 8 | Then load test (SCALE_PLAN §3.9). |
