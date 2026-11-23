# =============================================================================
#  bot11-web launcher (compatibility shim)
# -----------------------------------------------------------------------------
#  The real supervisor lives one level up: ..\stack.ps1
#  It starts Flask + this Next.js front-end + the Cloudflare tunnel, chooses
#  free ports automatically, and opens a window with the public link.
#
#     powershell -ExecutionPolicy Bypass -File bot11-web\start.ps1
#     powershell -ExecutionPolicy Bypass -File bot11-web\start.ps1 -Port 3200
#     powershell -ExecutionPolicy Bypass -File bot11-web\start.ps1 -Dev
# =============================================================================
param(
  [int]$Port = 3100,
  [switch]$Prod,
  [switch]$Dev,
  [switch]$NoTunnel
)

$root = Split-Path -Parent $PSScriptRoot
$stack = Join-Path $root 'stack.ps1'

$argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $stack, '-Start', '-FrontendPort', $Port)
if ($Dev) { $argList += '-Dev' }
if ($NoTunnel) { $argList += '-NoTunnel' }

& powershell.exe @argList
