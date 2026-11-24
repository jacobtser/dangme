# Starts the whole Dangme system on localhost, each server in its own window.
#
#   New stack                         Legacy (bot3tts, frozen — all current features)
#   - web  http://localhost:3200      - learner app (Next SPA)  http://localhost:3100
#   - api  http://localhost:8000      - Flask backend/original  http://localhost:10000
#
# Usage (from repo root):  powershell -ExecutionPolicy Bypass -File scripts\dev-all.ps1
# Stop: close the windows (or Ctrl+C in each).
# Port 3000 belongs to another local app — never use it.

$root = Split-Path -Parent $PSScriptRoot
$legacy = Join-Path $root 'bot3tts'

function Start-Server($title, $dir, $cmd, $port) {
    $busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($busy) { Write-Host "[$title] already running on :$port"; return }
    Start-Process powershell -WorkingDirectory $dir -ArgumentList '-NoExit', '-Command',
        "`$Host.UI.RawUI.WindowTitle = '$title :$port'; $cmd"
    Write-Host "[$title] starting on :$port"
}

Start-Server 'api'        (Join-Path $root 'apps\api')  'uv run uvicorn app.main:app --reload --port 8000' 8000
Start-Server 'web'        $root                         'pnpm dev:web' 3200
Start-Server 'legacy-flask' $legacy                     '.\.venv\Scripts\python.exe app.py' 10000
Start-Server 'legacy-app' (Join-Path $legacy 'bot11-web') 'npx next start -p 3100' 3100

Write-Host ''
Write-Host 'Open http://localhost:3200 — the home page links to every part of the system.'
