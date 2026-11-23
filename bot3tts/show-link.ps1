# =============================================================================
#  Dangme Kannelo - live tunnel link window
#  Started automatically by stack.ps1. Stays open and refreshes every 2s, so the
#  public (phone) link is always visible. New URLs are copied to the clipboard.
# =============================================================================
param([switch]$Once)

$ErrorActionPreference = 'SilentlyContinue'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$statusPath = Join-Path $env:TEMP 'opencode\stack-status.json'

function Get-StackState {
  if (-not (Test-Path $statusPath)) { return $null }
  try { return (Get-Content -Path $statusPath -Raw | ConvertFrom-Json) } catch { return $null }
}

function Write-Banner($state, [string]$copiedUrl) {
  $url = ''
  $backendPort = 0
  $frontendPort = 0
  $lanUrl = ''
  $updated = 'waiting for the supervisor ...'
  $backendOk = $false
  $frontendOk = $false
  $fresh = $false

  if ($state) {
    $url = [string]$state.publicUrl
    $backendPort = [int]$state.backendPort
    $frontendPort = [int]$state.frontendPort
    $lanUrl = [string]$state.lanUrl
    $backendOk = [bool]$state.backendHealthy
    $frontendOk = [bool]$state.frontendHealthy
    try {
      $when = [datetime]::Parse($state.updatedUtc).ToUniversalTime()
      $age = ([datetime]::UtcNow - $when).TotalSeconds
      $fresh = ($age -lt 60)
      $updated = (Get-Date).ToString('h:mm:ss tt')
      if (-not $fresh) { $updated = 'supervisor not updating (last ' + $when.ToLocalTime().ToString('h:mm:ss tt') + ')' }
    } catch { }
  }

  Clear-Host
  Write-Host ''
  Write-Host '  ============================================================' -ForegroundColor DarkCyan
  Write-Host '     DANGME KANNELO  -  OPEN THIS ON YOUR PHONE' -ForegroundColor Cyan
  Write-Host '  ============================================================' -ForegroundColor DarkCyan
  Write-Host ''

  if ($url) {
    Write-Host '     ' -NoNewline
    Write-Host $url -ForegroundColor Green
    if ($url -eq $copiedUrl) {
      Write-Host '     (copied to clipboard - just paste it in your phone)' -ForegroundColor DarkGray
    }
  } else {
    Write-Host '     Tunnel is starting ... usually 5-20 seconds.' -ForegroundColor Yellow
    Write-Host '     This window will update automatically.' -ForegroundColor DarkGray
  }

  Write-Host ''
  Write-Host '  ------------------------------------------------------------' -ForegroundColor DarkCyan
  Write-Host ('     Local     : http://localhost:{0}' -f $frontendPort)
  if ($lanUrl) { Write-Host ('     Same Wi-Fi: {0}' -f $lanUrl) }
  Write-Host ('     Backend   : port {0}  [{1}]' -f $backendPort, $(if ($backendOk) { 'healthy' } else { 'starting' }))
  Write-Host ('     Frontend  : port {0}  [{1}]' -f $frontendPort, $(if ($frontendOk) { 'up' } else { 'starting' }))
  Write-Host ('     Updated   : {0}' -f $updated)
  Write-Host '  ============================================================' -ForegroundColor DarkCyan
  Write-Host ''
  Write-Host '     This window refreshes every 2 seconds. Closing it does' -ForegroundColor DarkGray
  Write-Host '     NOT stop the server - use stop-app.bat to stop that.' -ForegroundColor DarkGray
  Write-Host ''
}

if ($Once) {
  $state = Get-StackState
  if ($state -and $state.publicUrl) { Write-Output $state.publicUrl; exit 0 }
  Write-Output '(no public URL yet)'
  exit 1
}

try {
  $size = New-Object System.Management.Automation.Host.Size(74, 24)
  $Host.UI.RawUI.WindowSize = $size
} catch { }

$lastUrl = ''
while ($true) {
  $state = Get-StackState
  $url = ''
  if ($state) { $url = [string]$state.publicUrl }

  if ($url -and $url -ne $lastUrl) {
    try { Set-Clipboard -Value $url } catch { }
    $lastUrl = $url
    Write-Host "New public link copied to clipboard: $url" -ForegroundColor Green
  }

  if ($url) {
    $Host.UI.RawUI.WindowTitle = 'PUBLIC: {0}' -f $url
  } else {
    $Host.UI.RawUI.WindowTitle = 'Dangme Kannelo - waiting for tunnel link...'
  }

  Write-Banner $state $lastUrl
  Start-Sleep -Seconds 2
}
