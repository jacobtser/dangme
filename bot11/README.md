# bot11

A modern, warm redesign of the **Dã́ngme Kãnélɔ** language-learning platform
front-end. Same Flask backend, same routes, same data — a completely new
look, feel and interaction layer.

> The original application is **never modified**. bot11 is fully additive: it
> layers new Jinja templates and new CSS/JS on top of the existing app.

---

## What's inside

```
bot11/
├─ run.py                 # launcher: serves the redesign over the existing app
├─ package.json           # Tailwind build scripts
├─ src/input.css          # the entire design system (tokens + components)
├─ static/
│  ├─ css/bot11.css       # compiled stylesheet (generated)
│  └─ js/bot11.js         # shared runtime + Bootstrap-Modal compatibility shim
└─ templates/             # redesigned Jinja templates (fall back to originals)
```

### Stack
- **Tailwind CSS v4** (CLI build, purged) for styling.
- **Alpine.js** (CDN) for lightweight interactivity on redesigned pages.
- **Vanilla JS** (`bot11.js`) for the shared runtime, page loader, toasts and a
  tiny `bootstrap.Modal` shim so existing app scripts keep working with **zero**
  Bootstrap dependency.
- **Fraunces** (display) + **Plus Jakarta Sans** (UI) from Google Fonts.

---

## Build the CSS

```bash
cd bot11
npm install          # first time only
npm run build        # one-off production build -> static/css/bot11.css
npm run watch        # rebuild while you edit templates / input.css
```

## Run the redesigned app

```bash
# from the project root
python bot11/run.py

# custom port
PORT=8080 python bot11/run.py
```

Then open the printed URL. Normal behaviour:

- `bot11/templates/*.html` are used when present.
- Any template not yet redesigned silently falls back to the original.
- Original assets keep serving from `/static/...`.
- Redesign assets serve from `/bot11/static/...`.

## Revert

Nothing to undo. Just run the app the usual way:

```bash
python app.py
```

---

## How a template is wired

Redesigned pages load the new design system and the shared runtime:

```jinja
<link rel="stylesheet" href="/bot11/static/css/bot11.css?v=1">
<script defer src="/bot11/static/js/bot11.js?v=1"></script>
```

**Every functional hook is preserved** — element ids, form `name`s, `data-*`
attributes, Jinja tags, `csrf_token()` and `url_for(...)` calls are identical to
the originals so `app_main.js`, the theme system, the games and all backend
routes continue to work unchanged.

## Design language

An earthy, refined palette rooted in Dangme/Ghanaian culture:

| Token        | Use                        | Value            |
|--------------|----------------------------|------------------|
| `clay`       | Primary brand / actions    | `#b4612f`        |
| `gold`       | Accent / highlights        | `#d6a03a`        |
| `kente-500`  | Success                    | `#1f7a4d`        |
| `ink`        | Text                       | `#251d15`        |
| `sand`       | Surfaces / backgrounds     | `#f9f4eb`        |

Rounded, soft-shadowed cards; pill buttons with a gentle lift; a serif display
face for headings and Dangme text; a clean sans for the interface.

---

## Status

| Area | Templates |
|------|-----------|
| Auth & landing | `index`, `login`, `register`, `choose_role`, `forgot_password`, `reset_password*` |
| Errors | `404`, `500` |
| App hub & games | `app`, `subjects`, `subject_games`, `study`, `*_game`, `time_seasons`, `teacher_dashboard`, `activity_logs`, `ai_demo` |

Templates are migrated file-by-file; anything not yet migrated falls back to the
original and is styled by layering `bot11.css` over the existing stylesheets.
