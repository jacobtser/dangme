# Dã́ngme Kãnélɔ — Dangme Language-Learning Platform

A complete platform for learning and translating **Dangme** (a low-resource Ghanaian
language), built on an unmodified **Flask** application. It combines:

1. **A learner web app** — English ⇄ Dangme translation with text-to-speech, ~40
   vocabulary/grammar/number games, progress tracking, a leaderboard and a teacher
   dashboard.
2. **Two redesigned front-ends** layered on top of that same backend:
   - **`bot11/`** — a Jinja + Tailwind redesign (same server, new templates).
   - **`bot11-web/`** — a Next.js 15 / React 19 single-page app (separate server).
3. **A neural machine-translation model** — a fine-tuned MarianMT pipeline for
   Dangme ⇄ English (training + inference + evaluation).

> **Hard rule for contributors:** the original backend (`app.py`, `routes.py`,
> `game_*.py`, `models.py`, templates, static JS) is **never modified**. Both
> redesigns are fully **additive** — nothing to undo, and you can always fall back
> to the original UI.

---

## Table of contents

- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Configuration (`.env`)](#configuration-env)
- [Running the app](#running-the-app)
- [Project structure](#project-structure)
- [Routes & features](#routes--features)
- [API cheat-sheet](#api-cheat-sheet)
- [Front-end redesigns](#front-end-redesigns)
- [Neural Machine Translation (the model)](#neural-machine-translation-the-model)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Checkpoints / resuming work](#checkpoints--resuming-work)

---

## Requirements

| Tool | Version | Notes |
|------|---------|-------|
| Python | **3.9** | All app dependencies are installed in the 3.9 interpreter on this machine. |
| Node.js | 18.18+ (24 recommended) | Only needed to build/run the redesigned front-ends. |
| RAM | 8 GB+ | NMT training is CPU-heavy; the learner app itself is light. |

> ⚠️ **On this machine the `python` command is the Windows Store stub** — it exits
> without running anything. Use **`py -3.9`** or the full path
> `C:\Users\jacob\AppData\Local\Programs\Python\Python39\python.exe` instead.
> (`py` with no version selects 3.13, which does **not** have the app's packages.)

---

## Quick start

```powershell
# 1) install Python dependencies (first time only)
py -3.9 -m pip install -r requirements.txt

# 2) make sure .env exists with a SECRET_KEY (see Configuration below)

# 3A) run the ORIGINAL app
py -3.9 app.py                       # -> http://127.0.0.1:10000

# 3B) run the bot11 Jinja redesign
py -3.9 bot11\run.py                 # -> http://127.0.0.1:10000

# 3C) run the bot11-web SPA (Flask + Next + Cloudflare tunnel, auto ports)
powershell -ExecutionPolicy Bypass -File bot11-web\start.ps1   # link window shows the URL
```

Or just use the bundled launcher (double-click it, or type `run` in cmd from the
repo root):

```cmd
run              :: redesigned UI  (bot11\run.py)  -> http://127.0.0.1:10000
run original     :: untouched app  (app.py)        -> http://127.0.0.1:10000
```

Register an account, sign in, and open `/app` for the games hub.

---

## Configuration (`.env`)

Environment variables are loaded by `python-dotenv` from a `.env` file in the repo
root. **Create one if it is missing** (never commit real secrets).

| Variable | Required | Default | Purpose |
|----------|:--------:|---------|---------|
| `SECRET_KEY` | **yes** | — | Flask session/CSRF signing key. The app refuses to start without it. |
| `DATABASE_URI` | no | `sqlite:///site.db` | SQLAlchemy connection string (`instance/site.db` by default). |
| `FLASK_DEBUG` | no | `false` | `true` enables the Flask reloader + debugger. |
| `MAIL_SERVER` | no | `smtp.gmail.com` | SMTP host for confirmation and password-reset mail. |
| `MAIL_PORT` | no | `587` | SMTP port. |
| `MAIL_USE_TLS` | no | `True` | STARTTLS for SMTP. |
| `MAIL_USERNAME` | no | — | SMTP account. |
| `MAIL_PASSWORD` | no | — | SMTP password / app password. |
| `MAIL_DEFAULT_SENDER` | no | `noreply@dangme.app` | From-address on outgoing mail. |
| `PUBLIC_APP_URL` | no | request `Origin` | Public SPA origin used in emailed confirmation/reset links (e.g. the tunnel URL). `FRONTEND_URL` is an alias. **Set this in production** so emailed links cannot be influenced by request headers. |
| `FIREBASE_*` | no | — | Firebase web config (`API_KEY`, `AUTH_DOMAIN`, `DATABASE_URL`, …). |
| `GROQ_API_KEY` / `DEEPSEEK_API_KEY` / `OPENROUTER_API_KEY` | no | — | Optional LLM providers for `/api/chat`. |
| `FLASK_ORIGIN` | no | `http://127.0.0.1:10000` | **bot11-web only** — backend address the Next proxy targets. |

Minimal `.env` to boot the app:

```env
SECRET_KEY=replace-with-a-long-random-string
DATABASE_URI=sqlite:///site.db
```

---

## Running the app

There are **three** ways to run it. All three share the same database and backend
code; only the presentation layer differs.

| # | Front-end | Command | URL | Backend |
|---|-----------|---------|-----|---------|
| 1 | Original (baseline) | `py -3.9 app.py` | http://127.0.0.1:10000 | Flask |
| 2 | **bot11** (Jinja redesign) | `py -3.9 bot11\run.py` | http://127.0.0.1:10000 | Flask |
| 3 | **bot11-web** (Next.js SPA) | `bot11-web\start.ps1` | auto (3100 default) | Flask auto (10000 default) + Next |

> Shortcut for #2: from the repo root, just type **`run`** (uses `run.cmd`).
> Type **`run original`** for #1.

### 1 — Original app

```powershell
cd C:\Users\jacob\OneDrive\Desktop\TESTING\bot3tts
py -3.9 app.py
```

Serves the original templates from `templates/` on port **10000**. This is the
untouched baseline — use it to compare against the redesigns.

### 2 — bot11 Jinja redesign

```powershell
py -3.9 bot11\run.py
```

`bot11/run.py` imports the unchanged `app` object from `app.py`, then layers a
Jinja `ChoiceLoader` so `bot11/templates/` wins and the original templates are the
fallback. Redesign assets are served under `/bot11/static/...`; the original
`/static/...` is untouched. Port **10000** (override with `PORT`, e.g.
`$env:PORT=8080; py -3.9 bot11\run.py`).

> Unlike `app.py`, this launcher **works from any folder** — it switches to the
> repo root before importing the app (the rule database `MODEL TRAINER.json` is
> loaded via a cwd-relative path, so plain `app.py` must be started from the root).

Rebuild the redesign CSS after editing `bot11/src/`:

```powershell
cd bot11; npm install; npm run build   # -> bot11/static/css/bot11.css
```

### 3 — bot11-web SPA (recommended)

```powershell
cd C:\Users\jacob\OneDrive\Desktop\TESTING\bot3tts
powershell -ExecutionPolicy Bypass -File bot11-web\start.ps1
```

The launcher starts the Flask backend (`bot11\run.py`, port 10000) in a new window,
then runs the Next dev server in the current window. Open
**http://localhost:3100**.

Manual equivalent:

```powershell
# terminal 1 — backend
py -3.9 bot11\run.py

# terminal 2 — front-end
cd bot11-web
npm install            # first time only
npm run dev            # dev server on :3100
# or:  npm run build && npm start
```

> Port **3100** is the default because port 3000 is used by another project on this
> machine. Override with `start.ps1 -Port 3200` or `npm run dev -- -p 3200`.
> Add `-Prod` to `start.ps1` to run a production build.

**Important:** never run two Flask processes on port 10000 at once — stop the
existing one first or the new one fails to bind.

---

## Project structure

```
dangme/  (repo root)
│
├── app.py                     Flask application factory (untouched)
├── routes.py                  ALL routes + game API endpoints (untouched)
├── models.py                  SQLAlchemy models: users, progress, GameSession…
├── extensions.py              db · login_manager · migrate · csrf · limiter
├── config.py                  NMT hyperparameters & paths
├── requirements.txt           Python dependencies
├── .env                       secrets/config (not committed)
├── run.cmd                    one-word launcher (redesigned UI; `run original`)
│
├── templates/                 original Jinja templates (26)
├── static/                    original CSS/JS/images/audio + PWA (sw.js)
├── instance/site.db           SQLite database (created on first run)
│
├── game_*.py                  per-game logic (vocab, number, math, boggle, …)
├── translator/, tokenizer/    translation + tokenizer helpers
├── data/, checkpoints/, logs/, reports/   NMT training artefacts
│
├── bot11/                     ► Jinja redesign (see bot11/README.md)
│   ├── run.py                 launcher: redesign templates over the real app
│   ├── templates/  static/  src/  package.json
│
└── bot11-web/                 ► Next.js SPA (see bot11-web/README.md)
    ├── start.ps1              launcher: Flask + Next
    ├── app/  components/  lib/  next.config.mjs  package.json
```

---

## Routes & features

### Accounts & shell
`/` (landing) · `/login` · `/register` · `/confirm-email/<token>` · `/choose-role` ·
`/forgot-password` · `/reset-password/<token>` · `/logout` · `/app` (games hub) ·
`/ai-demo` · `/health`

New registrations must confirm their email before signing in. The SPA uses the
JSON auth APIs under `/bot11/api/` (`login`, `register`, `resend-confirmation`,
`forgot-password`, `reset-password`); the HTML pages remain for non-SPA use.

### Translation & text-to-speech
`/api/translate` · `/api/translate/with-tts` · `/api/translate/suggest` ·
`/api/translate/add` · `/api/translate/stats` · `/api/dangme-suggest` ·
`/api/chat` · `/tts` · `/api/game/pronounce`

### Learning & study
`/study` · `/subjects` · `/subject/<slug>` ·
`/api/study/number-translate` · `/api/study/phonetics`

### Games (learner)
| Route | Game |
|-------|------|
| `/vocab-game` | Vocabulary multiple-choice (3 difficulties) |
| `/picture-game` | Picture & Names (14 categories, speed dash) |
| `/number-game` | Numbers, 8 levels + Matching Race |
| `/math-game` | Math in Dangme number words |
| `/currency-game` | Historical Dangme currency |
| `/time-seasons` | Days, months, seasons, directions |
| `/pronunciation` | Pronunciation — listen & spell / see & pick |
| `/boggle-game` | Dangme word search |
| `/crossword-game` | Crossword (3 difficulties) |
| `/memory-game` | Memory match |
| `/hangman-game` | Hangman (Dangme edition) |
| `/scramble-game` | Word scramble |
| `/wordladder-game` | Word ladder |
| `/flashcard` | Spaced-repetition flashcards (SM-2) |
| `/wordfamilies-game` | Thematic word families |
| `/compound-game` | Compound word builder |
| `/antonym-game` | Antonym / homonym match |
| `/verb-game` | Verb conjugation |
| `/nounclass-game` | Noun class / pluralisation |
| `/preposition-game` | Prepositions |
| `/sentence-game` | Sentence builder |
| `/fillblank-game` | Fill in the blank |
| `/minimal-pairs` | Minimal pairs |
| `/typing-game` | Dangme typing tutor |
| `/marketplace-game` | Marketplace / survival dialogues |
| `/daily-challenge` | Rotating daily challenge |

### Progress & admin
`/api/game/session` (writes leaderboard rows) · `/api/leaderboard` ·
`/api/leaderboard/user` · `/teacher-dashboard` ·
`/teacher-dashboard/export.csv` · `/activity_logs` (role-gated) · `/api/user`

---

## API cheat-sheet

All JSON APIs are namespaced under `/api`. The most-used ones:

```
GET  /api/user                         current user (or 401)
POST /api/translate                    {"text","from_language","to_language","model"?}
GET  /api/translate/models             opt-in model choices on this host
POST /tts                              text-to-speech audio
GET  /api/leaderboard?game=&limit=     global standings
GET  /api/leaderboard/user             your own stats
POST /api/game/session                 record a game round (leaderboard)
GET  /api/game/words                   vocabulary pool
POST /api/game/pronounce               TTS for a single word
```

Game question/check pairs (each game exposes `/question` and `/check`):
`/api/vocab-game/*`, `/api/picture-game/*`, `/api/number-game/*`,
`/api/math-game/*`, `/api/boggle/*`, `/api/memory/board`, `/api/hangman/*`,
`/api/currency/game/*`, `/api/time-game/*`, `/api/scramble/*`,
`/api/wordladder/*`, `/api/flashcard/*`, `/api/wordfamilies/*`,
`/api/compound/*`, `/api/verb/*`, `/api/nounclass/*`, `/api/preposition/*`,
`/api/sentence/*`, `/api/fillblank/*`, `/api/minimalpairs/*`, `/api/antonym/*`,
`/api/marketplace/*`, `/api/crossword/*`, `/api/game/synonyms/*`,
`/api/game/mention/*`, `/api/typing/*`, `/api/dailychallenge`.

`bot11/run.py` exposes the redesign assets; the SPA's CSRF bootstrap lives in
`routes.py` (added 2026-10-13 — see `LIVE-SERVER-NOTES.md`):

```
GET /bot11/static/<path>     redesign assets (bot11/run.py)
GET /bot11/api/csrf          public CSRF token bootstrap for the SPA (routes.py)
```

### Optional local translation models

The translator has an opt-in model picker on the typed and voice screens. With no
extra environment variables, every request uses the existing shipped pipeline and
the picker stays hidden. To offer a local V2 checkpoint, set one or both paths
before starting Flask:

```powershell
$env:DANGME_EN2DAG_MODEL = "C:\path\to\dangme_run_v2\checkpoints\en2dag\best"
$env:DANGME_DAG2EN_MODEL = "C:\path\to\dangme_run_v2_dag2en\checkpoints\dag2en\best"
```

`GET /api/translate/models` lists the choices; `POST /api/translate` accepts an
optional `"model"` field (`default`, `v2-en2dag`, `v2-dag2en`). V2 output is
marked `needs_review: true`, long text is translated one sentence per model call,
and any load/translation failure falls back to the default path. No live model is
swapped and no checkpoint is committed.

---

## Front-end redesigns

Both redesigns talk to the **same, untouched** backend and preserve every
functional hook (element `id`s, form `name`s, `data-*`, `csrf_token()`,
`url_for(...)`).

### `bot11/` — Jinja + Tailwind v4 (same server)
New templates layered ahead of the originals via a Jinja `ChoiceLoader`. Stack:
Tailwind v4 (CLI build) + Alpine.js (CDN) + a tiny vanilla runtime (`bot11.js`)
with a `bootstrap.Modal` compatibility shim (Bootstrap itself is dropped).
Palette: clay `#b4612f`, gold `#d6a03a`, kente `#1f7a4d`, ink `#251d15`,
sand `#f9f4eb`. Full details in **[`bot11/README.md`](bot11/README.md)**.

### `bot11-web/` — Next.js 15 + React 19 + Tailwind v4 (separate server, premium)
A single-page app that proxies `/api`, `/static`, `/bot11`, `/auth`,
`/confirm-email`, `/orature` and `/tts` to Flask via `next.config.mjs` rewrites,
so the browser only talks to the Next origin and the Flask session cookie just
works. `lib/api.ts` is the single fetch/CSRF layer.

**Premium redesign v2** (additive): a token-driven design system in
`app/globals.css` — geometric-sans UI type (Plus Jakarta Sans / Inter), **full
light + dark themes** (`.dark` + no-flash bootstrap), layered depth/glass,
**Framer Motion** micro-interactions, and a rebuilt glass nav, landing, hub and
game chrome. Dangme strings use the **`.dialect`** class pinned to **Times New
Roman** (non-negotiable). Pages: landing, login, forgot-password, reset-password,
translator, games hub, bilingual AI chat, Orature, speech, study, 8 games,
leaderboard and a styled 404. New accounts must confirm their email before
signing in; all real waits use the animated `Loader` (**25 routes**, 0 errors).
Full details in **[`bot11-web/README.md`](bot11-web/README.md)**.

---

## Neural Machine Translation (the model)

The platform's translation is backed by a production-ready **NMT system** for
English ⇄ Dangme, built on a fine-tuned **MarianMT** model with transfer learning
from multilingual pretraining.

| Piece | File |
|-------|------|
| Master training entry point | `run_training.py` |
| Hyperparameters & paths | `config.py` |
| Data prep / dataset / tokenizer | `preprocess.py`, `dataset.py`, `tokenizer.py` |
| Training loop | `train.py` |
| Evaluation | `evaluate.py`, `metrics.py` |
| Inference | `inference.py`, `translate.py` |
| Local Flask translator UI | `web_app.py` |

### Installation

```bash
py -3.9 -m pip install -r requirements.txt
# or the core set first:
py -3.9 -m pip install torch transformers sentencepiece sacrebleu flask
```

### Run the full training pipeline

```bash
py -3.9 run_training.py                 # English -> Dangme (default)
py -3.9 run_training.py --direction dag2en
py -3.9 run_training.py --skip-preprocess
py -3.9 run_training.py --preprocess-only
py -3.9 run_training.py --eval-only
```

This checks the environment, preprocesses `data/MODEL_TRAINER.json`, downloads the
pretrained MarianMT model (~300 MB, once), fine-tunes, saves the best model to
`checkpoints/best/`, and writes evaluation reports. Training auto-resumes from the
latest checkpoint when re-run.

**Expected time (CPU, 8 GB RAM):** ~1–2 h for 10 epochs, ~4–6 h for 30,
~10–14 h for 60. Early stopping (patience 8) halts when validation BLEU stalls.

### Translate / evaluate

```bash
py -3.9 translate.py "Hello, how are you?"
py -3.9 translate.py "e yaa" --direction dag2en
py -3.9 translate.py --interactive
py -3.9 evaluate.py                    # -> reports/test_evaluation_report.txt
py -3.9 web_app.py                     # standalone translator UI on :5000
```

### Embed it

```python
from inference import Translator

translator = Translator()
translator.load()
result = translator.translate("Hello, how are you?", direction="en2dag")
print(result["translation"])           # -> Dangme
```

The `Translator` class is thread-safe for read-only inference.

### Tuning (`config.py`)

```python
num_epochs       = 60     # more epochs = better (but slower)
batch_size       = 8      # reduce if you run out of memory
grad_accum_steps = 4      # effective batch = 32
dropout          = 0.3    # higher = less overfitting on small data
num_beams        = 4      # more beams = better but slower
```

**Why MarianMT + fine-tuning?** `Helsinki-NLP/opus-mt-en-mul` is pretrained on
150+ language pairs, giving strong multilingual transfer that reaches a
low-resource language like Dangme; it is far smaller/faster on CPU than mBART-50
or NLLB. The dataset is too small to train a transformer from scratch, so
fine-tuning is the state-of-the-art approach. Memorisation is held in check with
label smoothing (0.1), high dropout (0.3), early stopping and no-repeat-ngram
beam search.

---

## Testing

```bash
py -3.9 -m pytest tests/ -v
py -3.9 test_pipeline.py
```

For the SPA: `cd bot11-web; npm run build` (must compile with 0 type/lint errors).

The study/picture dataset has its own consistency audit:

```bash
py -3.9 audit_learning_data.py
```

It checks every noun has a Dangme/English label and a matching image, verifies
the generated category files match the master file, and guards the category
corrections (for example, no animal names left in **Plants & Fruits**).

### Orature pre-deploy checks

Run the single local gate before deploying:

```powershell
powershell -ExecutionPolicy Bypass -File .\verify-orature.ps1
```

It runs Python syntax checks, the Flask test suite, the Orature audit, the
TypeScript check and the Next.js production build. Add `-SkipBuild` for a quick
pass without the ~2 minute build.

The Orature audit on its own:

```bash
py -3.9 audit_orature.py
```

It verifies the manifest, media files, private provenance, API payload, media
route allowlist and training-corpus leakage.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `python` prints nothing / opens the Store | Use `py -3.9` or the full Python 3.9 path. |
| `ModuleNotFoundError` for flask/dotenv | You're on the wrong interpreter (e.g. `py` → 3.13). Use Python 3.9. |
| `SECRET_KEY environment variable is required` | Add `SECRET_KEY=...` to `.env`. |
| `WARNING: Rule database not found ... MODEL TRAINER.json` | You launched from outside the repo root. `cd` to the repo root first (or use `bot11\run.py`, which works anywhere). |
| Port 10000 already in use | The launcher (`start-app.bat` / `stack.ps1`) automatically uses the next free port. Only manual `app.py` runs need the port free. |
| SPA shows API errors | Check `stack.ps1 -Status` (it shows the real backend/frontend ports) and make sure the backend is healthy. |
| Port 3000/3100 in use | Automatic with `stack.ps1`/`start-app.bat`. Manual runs: use `start.ps1 -Port <n>` or `npm run dev -- -p <n>`. |
| Password-reset email not arriving | Fill the `MAIL_*` vars in `.env` (Gmail needs an app password). |
| Training very slow | Expected on CPU. Lower `num_epochs` in `config.py` for a first run. |
| Low BLEU (<10) early | Normal for the first epochs; chrF is more reliable for Dangme. |

---

## Checkpoints / resuming work

This repo keeps **resume/checkpoint docs** so work can continue after closing and
reopening the editor/AI. Each checkpoint begins with a **`▶ RESUME HERE`** block
holding a greppable **resume token** and a memorable **resume password**, the
last known state, and the exact next steps.

### Active checkpoint

```
Resume token    : DK-WEB-PREMIUM-V2
Resume password : clay-gold-kente
Scope           : bot11-web premium redesign v2 + auth/chat/Orature pass
Last known state: COMPLETE + GREEN  (25 routes, 0 errors; 22 pages 200; 5 tests)
```

**To resume:** search the repo for the token **`DK-WEB-PREMIUM-V2`** (or the
password **`clay-gold-kente`**), open the file it lives in, and read from the
`RESUME HERE` block down. The token changes or is bumped only when a new phase
starts, so an old token always points at the last durable stopping point.

### Checkpoint files

| File | Phase |
|------|-------|
| **[`bot11-web/RESUME.md`](bot11-web/RESUME.md)** | **Active** — Next.js SPA + premium redesign v2, email confirmation, SPA password reset, simplified chat, loaders and Orature order. |
| **[`bot11/RESUME.md`](bot11/RESUME.md)** | Jinja redesign phase (templates, build, smoke-test, cascade fixes, limitations). |
| **[`LIVE-SERVER-NOTES.md`](LIVE-SERVER-NOTES.md)** | Running the live server + Cloudflare tunnel for sharing the site with a remote user (resume token `DK-LIVE-SERVER`). |

Read the relevant one **first** when picking the project back up.

---

## Credits

Dangme learning platform + NMT pipeline. Built to run fully offline on a local
machine; optional Firebase and LLM providers are configured via `.env`.
