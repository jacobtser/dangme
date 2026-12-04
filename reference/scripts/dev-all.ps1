# Starts the whole Dangme system on localhost, each server in its own window.
#
#   New stack                              Legacy (bot3tts, frozen — all current features)
#   - web     http://localhost:3200        - learner app (Next SPA)  http://localhost:3100
#   - api     http://localhost:8000/docs   - Flask backend/original  http://localhost:10000
#   - worker  Celery (Redis: Render "dangme-redis-dev")
#   - mail    local catcher on 127.0.0.1:1025 — confirmation links print in its window
#
# Usage (from repo root):  powershell -ExecutionPolicy Bypass -File scripts\dev-all.ps1
# Stop: close the windows (or Ctrl+C in each).
# Port 3000 belongs to another local app — never use it.

$root = Split-Path -Parent $PSScriptRoot
$legacy = Join-Path $root 'bot3tts'
$api = Join-Path $root 'apps\api'

function Start-Server($title, $dir, $cmd, $port) {
    if ($port) {
        $busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        if ($busy) { Write-Host "[$title] already running on :$port"; return }
    }
    Start-Process powershell -WorkingDirectory $dir -ArgumentList '-NoExit', '-Command',
        "`$Host.UI.RawUI.WindowTitle = 'dangme $title'; $cmd"
    Write-Host "[$title] starting$(if ($port) { " on :$port" })"
}

Start-Server 'mail'         $root   'uv run --with aiosmtpd python scripts\dev_mail.py' 1025
Start-Server 'api'          $api    'uv run uvicorn app.main:app --reload --port 8000' 8000
# Windows has no fork(): Celery must use the solo pool here.
Start-Server 'worker'       $api    'uv run celery -A app.worker.celery_app worker --pool=solo --loglevel=info' $null
Start-Server 'web'          $root   'pnpm dev:web' 3200
Start-Server 'legacy-flask' $root   '.\bot3tts\.venv\Scripts\python.exe scripts\run_legacy_flask.py' 10000
Start-Server 'legacy-app'   (Join-Path $legacy 'bot11-web') 'npx next start -p 3100' 3100

Write-Host ''
Write-Host 'Open http://localhost:3200 — the home page links to every part of the system.'
Write-Host 'Register at http://localhost:3100; the confirmation link appears in the "dangme mail" window.'
