# bot11 — Resume / Checkpoint

**Saved:** 2026-10-11 · Do NOT delete this file. Read it first when resuming.

---

## What this project is
Frontend/UI/UX redesign of the Flask app in `C:\Users\jacob\OneDrive\Desktop\TESTING\bot3tts`
(Dangme TTS / translation language-learning platform). Delivered under the new name
**bot11** behind a launcher. **The original backend was never modified** — everything
is additive under `bot11/`.

## Hard constraints (re-check these before touching anything)
- NEVER modify backend/routes/core logic (`app.py`, `routes.py`, `game_*.py`, etc.).
- Preserve every functional hook: element `id`s, form `name`s, `data-*`, Jinja tags,
  `csrf_token()`, `url_for`. `static/js/app_main.js` and its dynamic games depend on them.
- `run.py` = Jinja `ChoiceLoader` (bot11 templates first, original fallback) +
  `/bot11/static/` route. Original files untouched.

## How to run / test / revert (from project root)
```cmd
cd bot11
npm install
npm run build        :: compiles bot11.css + bot11-app.css from src/
cd ..
python bot11\run.py  :: launches redesign on http://127.0.0.1:10000
```
- If `python` not found: `C:\Users\jacob\AppData\Local\Programs\Python\Python39\python.exe`
- Test: register → login → `/app` (hub), `/study`, `/subjects`, all games.
- Revert / compare: `python app.py` (original, no redesign).
- Dev CSS: `npm run dev` (watch) inside `bot11/`.

## Key architecture decisions
- **Stack:** Tailwind CSS v4 (CLI build, `@theme` tokens) + Alpine.js (CDN) via Flask/Jinja.
- **`bot11.css`** (47–50 KB): standalone pages (landing/auth/errors) — layered Tailwind output.
- **`bot11-app.css`** (11.6 KB): SKIN for complex/hub/game pages — **must stay UNLAYERED**.
  Reason: original legacy CSS (`app_base.css`, `base.css`, `responsive.css`, `mobile.css`,
  `app_extra.css`) has NO `@layer`, so **unlayered beats layered** in the cascade. Tailwind's
  layered output can never override it. Do NOT wrap app-skin.css in `@layer`.
- **Template strategy:** full rewrite for standalone pages (they load only `bot11.css`);
  copy-then-reskin for complex pages (swapped head, kept body/IDs, load `bot11-app.css`
  AFTER the original CSS).
- **Bootstrap fully dropped.** Only `index.html` used `new bootstrap.Modal`; app pages never
  called its APIs. Replaced by a `window.bootstrap.Modal` shim in `bot11.js`
  (`Bot11Modal`, `data-bs-dismiss`, ESC/backdrop, modal events).
- **`__BOOTSTRAP_USER_NAMES__` is HARMLESS** — it is just a variable name, keep it.

## Design tokens (in bot11/src/input.css `@theme` + legacy bridge)
- clay `#b4612f` (primary), gold `#d6a03a`, ink `#251d15`, sand `#f9f4eb`, kente green
  `#1f7a4d`, info `#2f6fa8`, danger `#bb3a2b`, warning `#c07a12`.
- Fonts: `--font-display: "Fraunces"` (headings), `--font-sans: "Plus Jakarta Sans"` (body).
- The legacy `:root` vars (`--primary`, `--accent`, `--gradient-start/end`, ...) are bridged so
  `app_main.js` theme system still works.

## Current state (ALL CONFIRMED WORKING, 2026-10-11)
- **24 templates** in `bot11/templates/` — Jinja compile **24 ok, 0 failed**.
- **10 redesigned standalone** pages: index, login, register, choose_role,
  forgot_password, reset_password, reset_password_complete, reset_password_expired, 404, 500.
- **14 reskinned legacy** pages (copied original, head-only swapped): app, study, subjects,
  subject_games, ai_demo, teacher_dashboard, activity_logs, currency_game, number_game,
  picture_game, vocab_game, math_game, time_seasons, test_mention_js.
- Heads now have: Google Fonts (Fraunces + Plus Jakarta Sans), Font Awesome 6.4.0,
  `bot11-app.css` LAST, `bot11.js` in head, **no Bootstrap**. `theme-color` = `#b4612f`.
- **Built assets** (in `bot11/static/`):
  - `css/bot11.css` — 50,614 B (Tailwind, standalone pages)
  - `css/bot11-app.css` — 12,500 B (unlayered skin + legacy inline-artifact overrides)
  - `js/bot11.js` — 7,847 B (Modal shim, loader, toast, scroll-reveal, SW, flash dismiss)
- **`bot11/src/app-skin.css`** = source for the unlayered skin (sidebar, nav, loader,
  toasts, onboarding, cards, buttons, forms, tables, subjects/games, theme selector).
- **Runtime smoke test: 20/20 passed** (register → login → all pages 200 with skin +
  bot11.js, zero Bootstrap; stylesheets/JS served correctly).

## Bugs FIXED during live testing
1. `url_for('index')` in login.html + register.html → real endpoint is **`home`**.
2. `url_for('forgot_password_page')` in reset_password_expired.html → **`forgot_password`**.
(Run-time tracebacks caught these — re-verify if you touch those templates.)

## Cascade fixes (found after the smoke test — it can't see fonts/order)
3. `subjects.html` + `subject_games.html` loaded `bot11-app.css` **before** their own
   inline `<style>` block, so equal-specificity legacy rules (Times New Roman headings)
   won ties. Moved the skin link to just before `</head>` (after `<style>`), matching the
   other 12 reskinned templates. **Rule: on reskinned pages the skin link must come AFTER
   any inline `<style>`.**
4. Skin display-font rule now `!important` + covers `.hero h1` / `.top-bar .brand`, so
   page `<style>` rules with higher specificity can no longer force Times New Roman.

## Confirmed NOT bugs (original app behavior — do not "fix")
- `/flashcard`, `/memory-game`, `/hangman-game`, etc. → **302 to `/app?play=<game>`**
  (real game routing pattern; those *game pages are not rendered standalone*).
- `/teacher-dashboard`, `/activity_logs` → **403** for non-teacher accounts (role-gated).
- `/choose-role` POST returns JSON (AJAX); GET renders the page — matches original.
- `name="names[]"` on register is never read server-side (`request.form.get('names')`) —
  same latently-broken behavior as the original template; preserved for parity.

## Actual route map (endpoints to use in templates)
Landing=`home` (`/`) · login=/login · register=/register · choose_role=/choose-role ·
forgot_password=/forgot-password · reset_password=/reset-password/<token> ·
app_route=/app · study_page=/study · subjects_page=/subjects ·
subject_page=/subject/<slug> · teacher_dashboard, activity_logs, ai_demo, *_page games.
Full list dumped to `C:\Users\jacob\AppData\Local\Temp\opencode\routes.txt` (temp — may vanish).

## Utility scripts (live in temp dir — recreate from note if wiped)
- `validate_jinja.py` — compile-check every `bot11/templates/*.html` →
  "24 ok, 0 failed".
- `smoke_e2e.py` / `final_check2.py` — register→login→page walk through `run.py`'s
  loader + `/bot11/static` assets. Both delete their test users afterward
  (dev DB left clean).

## Known limitations / follow-up ideas
- Inner sections of legacy pages still use **inline styles** that beat
  `bot11-app.css`. The *most visible* artifacts are now re-skinned with scoped
  `!important` rules in `src/app-skin.css` (section "LEGACY INLINE-ARTIFACT
  OVERRIDES"): `.study-card` grey boxes, `#sidebar-lb-user-stats` indigo
  gradient, `#sidebar-lb-game-summary` pale blue, `#boggle-input` dark navy,
  `#reveal-crossword-btn`, `.cat-card .overlay`. Remaining off-palette inline
  colours are minor (grey `#666/#888` text, subject accent chips `#4CAF50` etc.)
  and can wait.
- `bot11-app.css` restyles the shell + shared components, not every inline-styled sub-box.
- Consider: hover-polish on `study.html` game cards; deeper review of
  `test_mention_js.html` (it is a bare JS-parse harness with no visible UI —
  only its head was reskinned); optionally module-scope `index.html`'s terms
  modal to a shared partial.

## File tree (bot11/)
```
bot11/
  README.md            run/build/revert docs
  package.json         Tailwind v4 scripts (build:css, build:skin, build, watch*, dev)
  run.py               Flask launcher (ChoiceLoader + /bot11/static route)  [10000]
  src/input.css        design system -> static/css/bot11.css
  src/app-skin.css     unlayered skin  -> static/css/bot11-app.css
  static/css/          bot11.css, bot11-app.css  (built)
  static/js/bot11.js   runtime + Bootstrap-Modal shim
  templates/           24 templates (10 standalone + 14 reskinned)
```