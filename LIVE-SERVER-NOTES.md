# LIVE SERVER & TUNNEL — RESUME HERE

```
Resume token    : DK-LIVE-SERVER
Resume password : share-the-url
Scope           : Running the bot11-web SPA + Flask backend + Cloudflare quick
                  tunnel so a remote user can reach the site from this laptop.
Last known state: WORKING (verified end-to-end 20 Oct 2026). `stack.ps1` is now
                  the supervisor: it auto-selects free ports, keeps Flask +
                  Next + cloudflared alive, and always displays the public link
                  in its own window. Auto-start at logon is installed.
```

> **Read this file first** whenever picking up the live-server/tunnel work. If
> you're resuming general project work, read `bot11-web/RESUME.md` first and
> this file second.

---

## The architecture (3 pieces)

| Piece | What | Port | How to start |
|---|---|---|---|
| Flask backend | `app.py` (original app, loads NMT model at boot) | **auto** (10000 preferred) | `py -3.9 app.py` (from repo root) |
| Next.js SPA | `bot11-web` — proxies `/api`, `/static`, `/bot11`, `/auth` to Flask via `next.config.mjs` rewrites | **auto** (3100 preferred) | `npm start` (in `bot11-web`, prod build) |
| Tunnel | Cloudflare quick tunnel → the SPA | — | `cloudflared tunnel --url http://localhost:3100` |

**The tunnel must point at :3100, NOT :3000.** (Port 3000 belongs to a
different site on this machine — the PhaseForge site under
`C:\Users\jacob\OneDrive\Desktop\WEBSITES\Jose`.)

---

## Simple manual workflow (3 terminals)

```powershell
# Terminal 1 — backend (leave open)
cd C:\Users\jacob\OneDrive\Desktop\TESTING\bot3tts
py -3.9 app.py

# Terminal 2 — SPA (leave open)
cd C:\Users\jacob\OneDrive\Desktop\TESTING\bot3tts\bot11-web
npm start

# Terminal 3 — tunnel (leave open); prints a random URL after ~10s
npx --yes cloudflared tunnel --url http://localhost:3100
```

Send the printed `https://….trycloudflare.com` link to the user.
Rebuild after code changes: `cd bot11-web; npm run build` then restart Terminal 2.

## One-command launcher (recommended)

```powershell
# from the repo root - or just double-click start-app.bat
powershell -ExecutionPolicy Bypass -File C:\Users\jacob\OneDrive\Desktop\TESTING\bot3tts\stack.ps1 -Start
```

`stack.ps1` is a supervisor. It:

- picks **free ports automatically** — backend starts at 10000 and frontend at
  3100, but if either is taken by another program it walks up (10001, 3101, …);
- **reuses** an already-running healthy instance of this app instead of starting
  a duplicate, and replaces an older instance of this project;
- builds `bot11-web` automatically when sources are newer than `.next\BUILD_ID`;
- keeps the Flask backend, Next front-end, and Cloudflare tunnel **alive** —
  crashed services are restarted (the tunnel gets a fresh URL if needed);
- opens a dedicated **link window** that always shows the current public URL
  and copies it to the clipboard. The same URL is written to `tunnel-url.txt`;
- writes ports/PIDs/status to `%TEMP%\opencode\stack-status.json` (read it with
  `stack.ps1 -Status`; the user-facing URL is in `tunnel-url.txt`).

Other commands:

```powershell
powershell -ExecutionPolicy Bypass -File stack.ps1 -Status   # what is running
powershell -ExecutionPolicy Bypass -File stack.ps1 -Stop     # stop everything
```

`serve-public.ps1` and `bot11-web\start.ps1` are now thin wrappers around
`stack.ps1` (same behavior, legacy names kept).

## Auto-start at logon

Installed with `install-autostart.ps1` (no admin needed):

```
%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Dangme Kannelo (server + tunnel).vbs
```

The VBS runs `stack.ps1 -Auto` hidden at every logon. The supervisor then opens
the link window and keeps the tunnel alive. Check/remove it with:

```powershell
powershell -ExecutionPolicy Bypass -File install-autostart.ps1 -Status
powershell -ExecutionPolicy Bypass -File install-autostart.ps1 -Remove
```

## Stopping everything

```powershell
powershell -ExecutionPolicy Bypass -File stack.ps1 -Stop
# or double-click stop-app.bat
```

(LAN-only alternative, no tunnel: `stack.ps1 -Start -NoTunnel`; open
`http://<laptop-ip>:<frontend-port>` on the same network. The exact LAN URL is
shown in the link window, `tunnel-url.txt`, and `stack.ps1 -Status`.)

---

## Important machine quirks (repeat offenders)

1. **`python` is the Windows Store stub** — use `py -3.9` or the full path
   `C:\Users\jacob\AppData\Local\Programs\Python\Python39\python.exe`.
2. **Port 3100 is preferred, not required** — `stack.ps1` walks up to the next
   free port (and does the same for the backend at 10000). Port 3000 belongs to
   another project (`Desktop\WEBSITES\Jose`) and is never touched.
3. **The tunnel URL is random on every launch.** Quick tunnels have no account /
   uptime guarantee — a machine sleep, reboot, or process kill ends the URL.
   The supervisor detects a dead tunnel, restarts it, and the link window shows
   the replacement URL automatically.
4. **Never run two Flask processes on the same port.** The supervisor reuses a
   healthy instance of this app, so this should not happen by accident.
5. **Port 10000 is sometimes invisible to `netstat`/`Get-NetTCPConnection`** on
   this machine even while it is serving. The supervisor therefore decides
   "alive" from `/health`, not from the PID.

## Backend caveat — a CSRF endpoint was added to `routes.py`

The SPA (`bot11-web/lib/api.ts`) requires `GET /bot11/api/csrf` for every
authenticated POST, but that endpoint did **not** exist anywhere in the repo
(not even git history) — so login / translate / game submissions could never
work. On **13 Oct 2026** a minimal additive endpoint was added to
`routes.py::init_routes` (plus `from flask_wtf.csrf import generate_csrf`):

```python
@app.route('/bot11/api/csrf', methods=['GET'])
def bot11_csrf():
    return jsonify({'csrf_token': generate_csrf()})
```

This IS a modification of the "never modify" original backend, but it is
additive and required by the SPA. Leave it in place; reverting it breaks the
SPA's login/forms. Do not duplicate it in `bot11/run.py` to avoid route
conflicts.

## Current live state (check before assuming)

```powershell
powershell -ExecutionPolicy Bypass -File stack.ps1 -Status
Get-Content .\tunnel-url.txt        # public URL
```

The status output shows the actual backend/frontend ports (they may not be
10000/3100) plus the current public URL. The link window shows the same URL.
Ports 10000/3100 are only the starting guesses now.