# Data, model and image-credit notices

Written 2026-11-25 by the translator/corpus session (repo `jacobtser/translator`). Facts and
obligations that affect dangme but come from the translator work. Full detail lives in
`jacobtser/translator` → `docs/KEEP_IN_MIND/`.

## 1. Translation model

| | |
|---|---|
| In use on the PO's PC | `bot3tts/checkpoints/best` = translator project en2dag MarianMT (trained 2026-11-06), swapped in 2026-11-24 with PO approval |
| Previous model | `bot3tts/checkpoints/best_backup_20261124` (rollback: rename it back to `best`) |
| Direction | **English → Dangme only** (both old and new). `routes.py` only calls `en2dag`. |
| Evidence | Unseen test sentences: chrF++ 52.6 vs 33.0 (MT560, n=128), 39.9 vs 34.0 (Bible, n=296); PO (Dangme speaker) preferred it on 32 everyday sentences |
| Private copies | Hugging Face `jtdoku1/translator-en2dag` (model), `jtdoku1/dangme-corpora` (corpus v2 + held-out test) |
| Production | Not shipped. Render free plan runs rules-only (see `DEPLOYMENT.md`). Shipping it needs ≥2 GB RAM — a Phase 5 / budget decision for the PO. |

## 2. Copyright and licences of the training data

- About **76% of the corpus is Jehovah's Witnesses (JW.org) text** — copyrighted, no redistribution.
  The corpus and model repos must stay **private**. Never put corpus text in this repo, an image, a public
  bundle or a public issue.
- **GhanaNLP** Bible data in corpus v2 is **CC BY-NC 4.0 — non-commercial only.** If dangme becomes
  commercial, the translator session must rebuild the corpus without it and retrain first.
- **MT560** is CC BY 4.0: credit "michsethowusu/english-dangme_sentence-pairs_mt560" (e.g. About page).
- Whether model weights inherit these restrictions is unsettled: keep the weights private; serving
  translations from our own server is the lower-risk use. Get advice before any commercial launch.

## 3. Noun-picture credits (obligation, not optional)

PR #15 added 338 pictures from Wikimedia Commons to `bot3tts/static/game_images/NOUNS CATEGORIZED/`.

| Licence | Pictures | Obligation |
|---|---:|---|
| CC0 / public domain / PDM | 204 | none |
| CC BY 2.0–4.0 | 70 | credit author + link licence |
| CC BY-SA 2.0–4.0 (1 × 2.1 jp) | 63 | credit + link licence; resized copies stay under the same licence |
| GFDL | 1 — `insects_and_arachnids/ànũ̀nũ̀ĩ_ngmāne_flesh_fly.jpg` | credit + full GFDL text → **replace this picture** |

- Per-picture author, licence and source page: `bot3tts/static/game_images/NOUNS CATEGORIZED/IMAGE_CREDITS.csv`
  (added with this file). Pictures were modified: resized to 800 px, converted to JPEG.
- **Open for the dangme owner:** show these credits in the app (an "Image credits" page reached from the
  picture game, or a credit line under each picture). Until then the 134 CC BY / BY-SA / GFDL pictures
  are not used in line with their licences.
- The 1,361 pictures that were there before PR #15 have no credits file — their sources should be traced
  before wider release, and any with an unknown licence replaced.

## 4. Working across sessions

The translator session does not change dangme code, deployment, `AGENTS.md` or `SESSION_HANDOFF.md`.
Cross-area facts arrive as messages to the dangme sessions and as new-file PRs like this one.
Suggested follow-up for the dangme owner: link this file from `AGENTS.md`, and correct `AGENTS.md`
line 26, which still calls `checkpoints/best` "bidirectional … copied from Desktop/TESTING".
