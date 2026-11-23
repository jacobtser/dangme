# =============================================================================
#  serve-public.ps1 - compatibility wrapper around ..\stack.ps1
# -----------------------------------------------------------------------------
#  Previously this script freed ports 10000/3100 by killing their owners and
#  started everything detached. The supervisor now handles ports safely:
#  it reuses this app's healthy instance, replaces an older one, and falls
#  back to the next free port when a port belongs to another program.
#
#     powershell -ExecutionPolicy Bypass -File serve-public.ps1
#     powershell -ExecutionPolicy Bypass -File serve-public.ps1 -Rebuild
#     powershell -ExecutionPolicy Bypass -File serve-public.ps1 -Dev
# =============================================================================
param(
  [int]$Port = 3100,
  [switch]$Rebuild,
  [switch]$Dev
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$web = Join-Path $root 'bot11-web'
$stack = Join-Path $root 'stack.ps1'

if ($Rebuild) {
  Write-Host '[build] npm run build ...' -ForegroundColor Yellow
  Push-Location $web
  try { & npm.cmd run build } finally { Pop-Location }
}

$argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $stack, '-Start', '-FrontendPort', $Port)
if ($Dev) { $argList += '-Dev' }

& powershell.exe @argList
Start-Sleep -Seconds 2
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $stack -Status
