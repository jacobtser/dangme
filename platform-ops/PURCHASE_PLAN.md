# Purchase plan — speed and reliability for the live app

Written 2026-11-30. Prices were checked on public pages that day; check them again before paying.
Nothing here has been bought. Each step needs the owner's go-ahead.

## Why the live app is slow today

| Cause | Effect | Fixed for free? |
|---|---|---|
| Render **free** web service sleeps after ~15 min idle | First visit after a quiet spell waits ~60–90 s while the server wakes | Partly: keep-warm ping (below) |
| Free instance is small (0.1 CPU, 512 MB) and holds one V2 model at a time | Each translation is CPU-bound; switching direction reloads a model | No — needs a paid instance |
| Long text is split into short chunks, sent about one per second | A paragraph takes several seconds | Repeats are now cached on the device (PR in this batch) |
| Look & Tell calls an outside vision model (OpenRouter) | 3–15 s per photo | No — depends on that service |
| Uploaded study materials are stored on the Render disk | **Render's disk is wiped on every deploy, restart, plan change, and (on free) every time the server sleeps after ~15 min idle — so uploads can disappear overnight** | No — needs object storage (R2); do this before encouraging uploads |

## Step 0 — free, do now

| What | How | Cost |
|---|---|---|
| Keep the legacy API awake during the day | Free account at https://cron-job.org (or UptimeRobot) → new job: `GET https://dangme-legacy-api.onrender.com/health` every 10 minutes, **06:00–23:00 Ghana time only**. Render free gives 750 instance-hours a month **per workspace, shared by every free web service in it**. 17 h × 31 days ≈ 527 h for this service; the staging API and any other free service use the rest. If the total passes 750, Render suspends every free service in the workspace until next month — check usage in Render → Billing after the first week. | $0 |
| On-device translation cache | Done in this batch: the last 400 translated sentences answer instantly and work offline. | $0 |
| Cleaner, smaller game word list | Done in this batch (`bot3tts/data/game_lexicon.json`). | $0 |

Note: UptimeRobot's free plan is reported to be for non-commercial use only. If the app becomes commercial, use cron-job.org or a paid monitor.

## Step 1 — $7/month: no more cold starts (recommended first purchase)

**Render "Starter" web service for `dangme-legacy-api`** — about **$7/month**, 0.5 CPU, 512 MB, always on.
- Removes the 60–90 s wake-up and gives 5× the CPU of free, so translations are faster.
- Same memory as today, so the one-model-at-a-time setup keeps working unchanged.
- Before you switch: changing the plan starts a new server and wipes its disk. Ask the agent to copy
  any study-material uploads off the server first (or set up R2, Step 3).
- How: Render dashboard → `dangme-legacy-api` → Settings → Instance type → Starter → Save. Add a card under
  Account → Billing first. Then run `scripts/phase9/verify.ps1`. The keep-warm ping can be switched off.

## Step 2 — $25/month: fast translation in both directions

**Render "Standard"** — about **$25/month**, 1 CPU, 2 GB.
- Both V2 models stay loaded at once (no reload when switching English↔Dangme).
- Translation roughly 2× faster than Starter.
- This is the "≥2 GB plan" that open item 3 in the translator repo has been waiting on.
- How: same screen as Step 1 (same upload backup first), choose Standard. A dangme PR can then keep both V2 models resident
  (today's code loads one at a time on purpose).

## Step 3 — when uploads and users grow

| Service | Plan | Price | Trigger |
|---|---|---|---|
| Cloudflare R2 (file storage) | Free tier, then pay per GB | Free tier covers a small library | **Before many people upload materials** — Render's disk is not permanent |
| Neon Postgres | Launch (usage-based) | No minimum; $0.106 per CU-hour, $0.35 per GB-month; Neon says typical spend ~$15/month | When the free 100 CU-hours a month per project run out (Neon suspends the database until next month). A CU-hour is compute size × time: 400 hours at the smallest 0.25 CU size = 100 CU-hours |
| Vercel | Pro | $20/month per seat | Needed if the app becomes commercial, or if Hobby limits are hit (Hobby pauses when over its free usage) |

## Suggested order and total

| Order | Item | Monthly |
|---|---|---|
| now | Step 0 (free) | $0 |
| 1 | Render Starter for the legacy API | ~$7 |
| 2 | Render Standard instead of Starter | ~$25 (replaces the $7) |
| 3 | R2 for uploads | ~$0 at current size |
| later | Neon Launch, Vercel Pro | ~$15 + $20 |

Realistic budget for a fast, reliable app at today's size: **$7–25/month**.

## Sources (checked 2026-11-30)
- Render plans and billing: https://render.com/articles/render-vs-railway , https://render.com/articles/railway-vs-heroku , https://render.com/articles/how-much-does-cloud-application-hosting-cost-for-small-businesses
- Neon: https://neon.com/pricing
- Render free instances (spin-down, 750 hours, ephemeral disk): https://render.com/docs/free
- Vercel: https://vercel.com/pricing , https://vercel.com/docs/plans
- UptimeRobot: https://uptimerobot.com/pricing.md
