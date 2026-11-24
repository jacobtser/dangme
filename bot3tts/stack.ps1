# =============================================================================
#  Dangme Kannelo - stack supervisor
# -----------------------------------------------------------------------------
#  Starts and keeps alive:
#     Flask backend  (app.py via serve_backend.py)   auto port, default 10000
#     Next.js SPA    (bot11-web)                     auto port, default 3100
#     Cloudflare quick tunnel                        -> the SPA port
#
#  If a port is already taken by an unrelated program, the next free port is
#  used. If it is taken by an older instance of THIS app, that instance is
#  replaced. If it is a healthy instance of this app, it is reused.
#
#  Writes:
#     stack-status.json   (ports / PIDs / public URL - read by show-link.ps1)
#     tunnel-url.txt      (just the public URL)
#
#  Usage:
#     powershell -ExecutionPolicy Bypass -File stack.ps1 -Start
#     powershell -ExecutionPolicy Bypass -File stack.ps1 -Status
#     powershell -ExecutionPolicy Bypass -File stack.ps1 -Stop
#     powershell -ExecutionPolicy Bypass -File stack.ps1 -Auto   (logon)
# =============================================================================
param(
  [int]$BackendPort = 10000,
  [int]$FrontendPort = 3100,
  [switch]$Dev,
  [switch]$Auto,
  [switch]$NoTunnel,
  [switch]$NoLinkWindow,
  [switch]$Start,
  [switch]$Status,
  [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$script:root = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:web = Join-Path $script:root 'bot11-web'
$script:logDir = Join-Path $env:TEMP 'opencode'
$script:logPath = Join-Path $script:logDir 'stack.log'
# Status is written every few seconds; keep it in TEMP so OneDrive does not
# constantly sync it. The user-facing URL file stays in the repo root.
$script:statusPath = Join-Path $script:logDir 'stack-status.json'
$script:urlPath = Join-Path $script:root 'tunnel-url.txt'
$script:tunnelLog = Join-Path $script:logDir 'tunnel.log'
$script:cloudflared = $null
$script:devMode = [bool]$Dev
$script:state = [ordered]@{
  app             = 'dangme-kannelo'
  supervisorPid   = $PID
  updatedUtc      = ''
  mode            = $(if ($Dev) { 'dev' } else { 'prod' })
  backendPort     = 0
  frontendPort    = 0
  backendPid      = 0
  frontendPid     = 0
  tunnelPid       = 0
  linkPid         = 0
  backendReused   = $false
  frontendReused  = $false
  publicUrl       = ''
  localUrl        = ''
  lanUrl          = ''
  backendHealthy  = $false
  frontendHealthy = $false
  tunnelHealthy   = $false
  note            = ''
}

New-Item -ItemType Directory -Force -Path $script:logDir | Out-Null

# ---------------------------------------------------------------------------
#  Small helpers
# ---------------------------------------------------------------------------
function Write-Log {
  param([string]$Message, [string]$Level = 'INFO')
  $line = '[{0}] [{1}] {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Level, $Message
  Add-Content -Path $script:logPath -Value $line -Encoding UTF8 -ErrorAction SilentlyContinue
  if (-not $Auto) { Write-Host $line }
}

function Save-State {
  $script:state.updatedUtc = (Get-Date).ToUniversalTime().ToString('o')
  $script:state.localUrl = 'http://localhost:{0}' -f $script:state.frontendPort
  $tmp = $script:statusPath + '.tmp'
  try {
    ($script:state | ConvertTo-Json -Depth 5) | Set-Content -Path $tmp -Encoding UTF8
    Move-Item -Force -Path $tmp -Destination $script:statusPath
  } catch {
    Write-Log "Could not write status file: $($_.Exception.Message)" 'WARN'
  }
  if ($script:state.publicUrl) {
    $existing = Get-Content -Path $script:urlPath -Raw -ErrorAction SilentlyContinue
    if ($null -eq $existing -or $existing.Trim() -ne $script:state.publicUrl) {
      Set-Content -Path $script:urlPath -Value $script:state.publicUrl -Encoding ASCII -ErrorAction SilentlyContinue
    }
  }
}

function Read-State {
  if (-not (Test-Path $script:statusPath)) { return $null }
  try { return (Get-Content -Path $script:statusPath -Raw | ConvertFrom-Json) } catch { return $null }
}

function Test-ProcessAlive {
  param([int]$ProcessId)
  if (-not $ProcessId -or $ProcessId -le 0) { return $false }
  return [bool](Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)
}

function Get-ListenerPid {
  param([int]$Port)
  # Get-NetTCPConnection works for most ports; netstat is the fallback (on this
  # machine some listeners - notably :10000 - are not always listed).
  $conn = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) { return [int]$conn.OwningProcess }
  $lines = netstat -ano | Select-String -Pattern (':{0}\s' -f $Port) -ErrorAction SilentlyContinue
  foreach ($line in $lines) {
    if ($line.Line -match 'LISTENING\s+(\d+)\s*$') { return [int]$Matches[1] }
  }
  # Last resort: this machine sometimes hides the :10000 listener from
  # LISTEN queries, but other socket states still carry the owning PID.
  $any = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue |
    Where-Object { $_.OwningProcess -gt 0 } | Select-Object -First 1
  if ($any) { return [int]$any.OwningProcess }
  return 0
}

function Test-PortFree {
  param([int]$Port)
  # Check both wildcard and loopback explicitly: on Windows a process can bind
  # 127.0.0.1:PORT while another binds 0.0.0.0:PORT, which would otherwise look
  # "free" but leave clients hitting the wrong app.
  foreach ($addr in @([System.Net.IPAddress]::Any, [System.Net.IPAddress]::Loopback)) {
    try {
      $l = [System.Net.Sockets.TcpListener]::new($addr, $Port)
      $l.Start(); $l.Stop()
    } catch [System.Net.Sockets.SocketException] {
      return $false
    } catch { return $false }
  }
  foreach ($addr in @([System.Net.IPAddress]::IPv6Any, [System.Net.IPAddress]::IPv6Loopback)) {
    try {
      $l6 = [System.Net.Sockets.TcpListener]::new($addr, $Port)
      $l6.Start(); $l6.Stop()
    } catch [System.Net.Sockets.SocketException] {
      if ($_.Exception.SocketErrorCode -eq [System.Net.Sockets.SocketError]::AddressAlreadyInUse) { return $false }
    } catch { }
  }
  return $true
}

function Find-FreePort {
  param([int]$StartAt, [int]$MaxTries = 100)
  for ($p = $StartAt; $p -lt ($StartAt + $MaxTries); $p++) {
    if (Test-PortFree $p) { return $p }
  }
  throw "No free port found between $StartAt and $($StartAt + $MaxTries - 1)"
}

function Get-HttpCode {
  param([string]$Url)
  $out = & curl.exe -s -o NUL -w '%{http_code}' --max-time 3 $Url 2>$null
  $code = 0
  [void][int]::TryParse(($out | Select-Object -First 1), [ref]$code)
  return $code
}

function Get-HttpBody {
  param([string]$Url)
  return ((& curl.exe -s --max-time 4 $Url 2>$null) -join "`n")
}

function Test-OurBackend {
  param([int]$Port)
  if (-not $Port) { return $false }
  $body = Get-HttpBody ('http://127.0.0.1:{0}/health' -f $Port)
  return ($body -match '"status"\s*:\s*"healthy"')
}

function Test-OurFrontend {
  param([int]$Port)
  if (-not $Port) { return $false }
  $body = Get-HttpBody ('http://127.0.0.1:{0}/stack-health' -f $Port)
  return ($body -match 'dangme-kannelo')
}

function Test-OwnNextProcess {
  param([int]$ProcessId)
  if (-not $ProcessId) { return $false }
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$ProcessId" -ErrorAction SilentlyContinue
  if (-not $proc) { return $false }
  $cmd = [string]$proc.CommandLine
  return ($cmd -match 'bot11-web' -and $cmd -match 'next')
}

function Test-PythonCanRunBackend([string]$Exe, [string[]]$Prefix) {
  # Probe with a local error preference: under Windows PowerShell 5.1 a native
  # command's stderr can throw when $ErrorActionPreference is 'Stop'.
  $saved = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    # Core packages serve_backend.py needs at startup (not just Flask).
    & $Exe @Prefix -c "import flask, flask_sqlalchemy, flask_login, flask_wtf, flask_limiter, flask_mail, torch, transformers" 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  } finally {
    $ErrorActionPreference = $saved
  }
}

function Get-PythonLauncher {
  # 1. Explicit override: set DANGME_PYTHON to the interpreter that has the
  #    backend's dependencies installed (e.g. a venv's python.exe).
  if ($env:DANGME_PYTHON -and (Test-Path $env:DANGME_PYTHON)) {
    return @{ Exe = $env:DANGME_PYTHON; Prefix = @() }
  }
  # 2. The py launcher with the version the app targets (Dockerfile: 3.11).
  #    The newest Python on PATH may not have Flask/torch installed.
  $py = Get-Command py -ErrorAction SilentlyContinue
  if ($py -and (Test-PythonCanRunBackend $py.Source @('-3.11'))) {
    return @{ Exe = $py.Source; Prefix = @('-3.11') }
  }
  # 3. Whatever is on PATH, if it can import Flask.
  $python = Get-Command python -ErrorAction SilentlyContinue
  if ($python -and (Get-Item $python.Source).Length -gt 0 -and (Test-PythonCanRunBackend $python.Source @())) {
    return @{ Exe = $python.Source; Prefix = @() }
  }
  throw 'No Python with the backend packages found. Set DANGME_PYTHON, or install requirements for Python 3.11 (py -3.11).'
}

function Get-LanIp {
  try {
    $ip = (Test-Connection -ComputerName $env:COMPUTERNAME -Count 1 -ErrorAction Stop).IPV4Address.IPAddressToString
    if ($ip) { return $ip }
  } catch { }
  try {
    $ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
      Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
      Select-Object -First 1).IPAddress
    if ($ip) { return $ip }
  } catch { }
  return '127.0.0.1'
}

# ---------------------------------------------------------------------------
#  Port selection: reuse our healthy app, replace our old app, else next free
# ---------------------------------------------------------------------------
function Select-ServicePort {
  param([int]$Preferred, [ValidateSet('backend', 'frontend')][string]$Kind)

  if (Test-PortFree $Preferred) {
    return @{ Port = $Preferred; Reuse = $false }
  }

  if ($Kind -eq 'backend' -and (Test-OurBackend $Preferred)) {
    Write-Log "Reusing healthy backend already on port $Preferred"
    return @{ Port = $Preferred; Reuse = $true }
  }
  if ($Kind -eq 'frontend' -and (Test-OurFrontend $Preferred)) {
    Write-Log "Reusing healthy frontend already on port $Preferred"
    return @{ Port = $Preferred; Reuse = $true }
  }

  $listenerPid = Get-ListenerPid $Preferred
  if ($Kind -eq 'frontend' -and (Test-OwnNextProcess $listenerPid)) {
    Write-Log "Replacing older frontend (PID $listenerPid) on port $Preferred"
    Stop-Process -Id $listenerPid -Force -ErrorAction SilentlyContinue
    for ($i = 0; $i -lt 20; $i++) {
      Start-Sleep -Milliseconds 250
      if (Test-PortFree $Preferred) { break }
    }
    if (Test-PortFree $Preferred) { return @{ Port = $Preferred; Reuse = $false } }
  }

  $alt = Find-FreePort ($Preferred + 1)
  Write-Log "Port $Preferred is busy ($Kind) - using $alt instead" 'WARN'
  return @{ Port = $alt; Reuse = $false }
}

# ---------------------------------------------------------------------------
#  Build check (production mode only)
# ---------------------------------------------------------------------------
function Test-BuildStale {
  $buildId = Join-Path $script:web '.next\BUILD_ID'
  if (-not (Test-Path $buildId)) { return $true }
  $ref = (Get-Item $buildId).LastWriteTimeUtc
  $dirs = @(
    (Join-Path $script:web 'app'),
    (Join-Path $script:web 'components'),
    (Join-Path $script:web 'lib')
  )
  $newest = Get-ChildItem -Path $dirs -Recurse -File -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
  if ($newest -and $newest.LastWriteTimeUtc -gt $ref) { return $true }
  foreach ($rel in 'middleware.ts', 'next.config.mjs', 'package.json', 'tsconfig.json', 'postcss.config.mjs') {
    $f = Join-Path $script:web $rel
    if ((Test-Path $f) -and ((Get-Item $f).LastWriteTimeUtc -gt $ref)) { return $true }
  }
  return $false
}

function Invoke-FrontendBuild {
  Write-Log 'Source is newer than the production build - running npm run build ...'
  $out = Join-Path $script:logDir 'build.log'
  Push-Location $script:web
  try {
    & npm.cmd run build *> $out
    if ($LASTEXITCODE -ne 0) {
      throw "npm run build failed (exit $LASTEXITCODE). See $out"
    }
  } finally {
    Pop-Location
  }
  Write-Log 'Frontend build complete'
}

# ---------------------------------------------------------------------------
#  Service start / wait
# ---------------------------------------------------------------------------
function Start-Backend {
  param([int]$Port)
  $py = Get-PythonLauncher
  $env:FLASK_PORT = [string]$Port
  Remove-Item Env:FLASK_DEBUG -ErrorAction SilentlyContinue
  $argLine = (@($py.Prefix) + @('-u', ('"{0}"' -f (Join-Path $script:root 'serve_backend.py')))) -join ' '
  $p = Start-Process -FilePath $py.Exe -ArgumentList $argLine -WorkingDirectory $script:root `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $script:logDir 'backend.out.log') `
    -RedirectStandardError (Join-Path $script:logDir 'backend.err.log')
  Write-Log "Started backend on port $Port (PID $($p.Id))"
  return $p
}

function Start-Frontend {
  param([int]$Port, [int]$BackendPort)
  $nextBin = Join-Path $script:web 'node_modules\next\dist\bin\next'
  if (-not (Test-Path $nextBin)) { throw "Next.js not installed (missing $nextBin)" }
  $env:FLASK_ORIGIN = 'http://127.0.0.1:{0}' -f $BackendPort
  $verb = if ($script:devMode) { 'dev' } else { 'start' }
  $argLine = '"{0}" {1} -p {2} -H 0.0.0.0' -f $nextBin, $verb, $Port
  $p = Start-Process -FilePath 'node' -ArgumentList $argLine -WorkingDirectory $script:web `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $script:logDir 'frontend.out.log') `
    -RedirectStandardError (Join-Path $script:logDir 'frontend.err.log')
  Write-Log "Started frontend on port $Port (PID $($p.Id), backend $BackendPort, $verb)"
  return $p
}

function Find-Cloudflared {
  $candidates = @(
    (Join-Path $env:TEMP 'opencode\cloudflared.exe'),
    (Join-Path $script:root 'cloudflared.exe')
  )
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  $cached = Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx" -Recurse -Filter 'cloudflared.exe' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($cached) { return $cached.FullName }

  $dest = Join-Path $env:TEMP 'opencode\cloudflared.exe'
  try {
    Write-Log 'cloudflared.exe not found - downloading it once ...' 'WARN'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' `
      -OutFile $dest -UseBasicParsing
    return $dest
  } catch {
    Write-Log "Could not download cloudflared: $($_.Exception.Message)" 'ERROR'
    return $null
  }
}

function Read-TunnelUrl {
  foreach ($f in @($script:tunnelLog, (Join-Path $script:logDir 'tunnel.out.log'), (Join-Path $script:logDir 'tunnel.err.log'))) {
    if (Test-Path $f) {
      $m = Select-String -Path $f -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue |
        Select-Object -First 1
      if ($m) { return $m.Matches[0].Value }
    }
  }
  return $null
}

function Start-Tunnel {
  param([int]$TargetPort)
  if ($NoTunnel) { return @{ Process = $null; Url = $null } }
  if (-not $script:cloudflared) {
    $script:cloudflared = Find-Cloudflared
    if (-not $script:cloudflared) { return @{ Process = $null; Url = $null } }
  }

  Remove-Item $script:tunnelLog -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $script:logDir 'tunnel.out.log') -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $script:logDir 'tunnel.err.log') -Force -ErrorAction SilentlyContinue

  $argLine = 'tunnel --url http://127.0.0.1:{0} --no-autoupdate --loglevel info --logfile "{1}"' -f $TargetPort, $script:tunnelLog
  $p = Start-Process -FilePath $script:cloudflared -ArgumentList $argLine -WorkingDirectory $script:root `
    -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $script:logDir 'tunnel.out.log') `
    -RedirectStandardError (Join-Path $script:logDir 'tunnel.err.log')
  Write-Log "Started Cloudflare tunnel -> http://127.0.0.1:$TargetPort (PID $($p.Id))"

  $url = $null
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    $url = Read-TunnelUrl
    if ($url) { break }
    if ($p.HasExited) { break }
  }
  if ($url) {
    Write-Log "Tunnel URL: $url" 'INFO'
  } else {
    Write-Log 'Tunnel did not report a public URL yet (will keep trying)' 'WARN'
  }
  return @{ Process = $p; Url = $url }
}

function Wait-BackendHealthy {
  param([int]$Seconds = 180)
  $deadline = (Get-Date).AddSeconds($Seconds)
  $tick = 0
  while ((Get-Date) -lt $deadline) {
    if (Test-OurBackend $script:state.backendPort) { return $true }
    $tick++
    if ($tick % 5 -eq 0) { Save-State }
    Start-Sleep -Seconds 2
  }
  return $false
}

function Wait-FrontendHealthy {
  param([int]$Seconds = 180)
  $deadline = (Get-Date).AddSeconds($Seconds)
  $tick = 0
  while ((Get-Date) -lt $deadline) {
    if (Test-OurFrontend $script:state.frontendPort) { return $true }
    $tick++
    if ($tick % 5 -eq 0) { Save-State }
    Start-Sleep -Seconds 1
  }
  return $false
}

# ---------------------------------------------------------------------------
#  Link window
# ---------------------------------------------------------------------------
function Get-LinkWindowPid {
  $proc = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'show-link\.ps1' } |
    Select-Object -First 1
  if ($proc) { return [int]$proc.ProcessId }
  return 0
}

function Start-LinkWindow {
  if ($NoLinkWindow) { return 0 }
  $scriptPath = Join-Path $script:root 'show-link.ps1'
  if (-not (Test-Path $scriptPath)) { return 0 }

  $argLine = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $scriptPath
  $conhost = Join-Path $env:SystemRoot 'System32\conhost.exe'
  if (Test-Path $conhost) {
    # Force a NEW console window. A plain Start-Process from the hidden
    # supervisor can attach the child to the supervisor's invisible console,
    # making the link window impossible to see.
    Start-Process -FilePath $conhost -ArgumentList $argLine -WorkingDirectory $script:root | Out-Null
  } else {
    Start-Process -FilePath 'powershell.exe' `
      -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $scriptPath) `
      -WorkingDirectory $script:root -WindowStyle Normal | Out-Null
  }

  Start-Sleep -Milliseconds 900
  $p = Get-LinkWindowPid
  if ($p) { Write-Log "Opened tunnel-link window (PID $p)" }
  return $p
}

function Ensure-LinkWindow {
  if ($NoLinkWindow) { return }
  $existing = Get-LinkWindowPid
  if ($existing) {
    $script:state.linkPid = $existing
    return
  }
  $script:state.linkPid = Start-LinkWindow
}

# ---------------------------------------------------------------------------
#  Restart helpers
# ---------------------------------------------------------------------------
function Restart-Backend {
  Write-Log 'Backend is not responding - restarting it' 'WARN'
  if (Test-ProcessAlive $script:state.backendPid) {
    Stop-Process -Id $script:state.backendPid -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
  $port = $script:state.backendPort
  if (-not (Test-PortFree $port)) {
    $port = Find-FreePort ($port + 1)
  }
  $p = Start-Backend $port
  $script:state.backendPid = $p.Id
  if ($port -ne $script:state.backendPort) {
    $script:state.backendPort = $port
    Write-Log "Backend moved to port $port - restarting frontend with the new origin" 'WARN'
    Restart-Frontend
  }
  $script:state.backendReused = $false
  $script:state.backendHealthy = Wait-BackendHealthy 180
  if ($script:state.backendHealthy) {
    Write-Log 'Backend is healthy again'
  } else {
    Write-Log 'Backend still not healthy after 180s' 'ERROR'
  }
}

function Restart-Frontend {
  Write-Log 'Frontend is not responding - restarting it' 'WARN'
  if (Test-ProcessAlive $script:state.frontendPid) {
    Stop-Process -Id $script:state.frontendPid -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
  $port = $script:state.frontendPort
  if (-not (Test-PortFree $port)) {
    $port = Find-FreePort ($port + 1)
  }
  $p = Start-Frontend $port $script:state.backendPort
  $script:state.frontendPid = $p.Id
  $script:state.frontendReused = $false
  if ($port -ne $script:state.frontendPort) {
    $script:state.frontendPort = $port
    Write-Log "Frontend moved to port $port - restarting tunnel" 'WARN'
    Restart-Tunnel
  }
  $script:state.frontendHealthy = Wait-FrontendHealthy 180
  if ($script:state.frontendHealthy) {
    Write-Log 'Frontend is healthy again'
  } else {
    Write-Log 'Frontend still not healthy after 180s' 'ERROR'
  }
}

function Restart-Tunnel {
  if ($NoTunnel) { return }
  Write-Log 'Tunnel is not running - restarting it' 'WARN'
  if (Test-ProcessAlive $script:state.tunnelPid) {
    Stop-Process -Id $script:state.tunnelPid -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
  $r = Start-Tunnel $script:state.frontendPort
  if ($r.Process) { $script:state.tunnelPid = $r.Process.Id }
  if ($r.Url) {
    $script:state.publicUrl = $r.Url
    $script:state.tunnelHealthy = $true
    try { Set-Clipboard -Value $r.Url -ErrorAction SilentlyContinue } catch { }
  } else {
    $script:state.tunnelHealthy = $false
  }
}

# ---------------------------------------------------------------------------
#  Status / stop modes
# ---------------------------------------------------------------------------
function Show-StackStatus {
  $s = Read-State
  if (-not $s) {
    Write-Host 'Dangme Kannelo is not running (no stack-status.json).' -ForegroundColor Yellow
    Write-Host 'Start it with:  start-app.bat'
    return
  }
  $supAlive = Test-ProcessAlive $s.supervisorPid
  $beAlive = Test-ProcessAlive $s.backendPid
  $feAlive = Test-ProcessAlive $s.frontendPid
  $tuAlive = Test-ProcessAlive $s.tunnelPid
  Write-Host ''
  Write-Host '  DANGME KANNELO - STACK STATUS' -ForegroundColor Cyan
  Write-Host '  ------------------------------------------------------------'
  Write-Host ('  Supervisor : {0} (PID {1})' -f $(if ($supAlive) { 'running' } else { 'NOT running' }), $s.supervisorPid)
  $beText = if ($s.backendReused) { 'reused instance' } elseif ($beAlive) { 'process up' } else { 'DOWN' }
  if ($s.backendHealthy) { $beText += ', healthy' } elseif ($beAlive) { $beText += ', starting' }
  $feText = if ($s.frontendReused) { 'reused instance' } elseif ($feAlive) { 'process up' } else { 'DOWN' }
  if ($s.frontendHealthy) { $feText += ', healthy' } elseif ($feAlive) { $feText += ', starting' }
  Write-Host ('  Backend    : port {0}  ({1}, PID {2})' -f $s.backendPort, $beText, $s.backendPid)
  Write-Host ('  Frontend   : port {0}  ({1}, PID {2})' -f $s.frontendPort, $feText, $s.frontendPid)
  Write-Host ('  Tunnel     : {0}  ({1}, PID {2})' -f $(if ($s.publicUrl) { $s.publicUrl } else { '(waiting for URL)' }), $(if ($tuAlive) { 'process up' } else { 'DOWN' }), $s.tunnelPid)
  if ($s.publicUrl) { Write-Host ('  PUBLIC     : ' + $s.publicUrl) -ForegroundColor Green }
  Write-Host ('  Local      : ' + $s.localUrl)
  if ($s.lanUrl) { Write-Host ('  LAN        : ' + $s.lanUrl) }
  Write-Host ('  Updated    : ' + $s.updatedUtc)
  Write-Host ''
}

function Stop-Stack {
  $s = Read-State
  Write-Host 'Stopping Dangme Kannelo stack ...' -ForegroundColor Yellow

  $pids = @()
  if ($s) {
    foreach ($id in @($s.linkPid, $s.tunnelPid, $s.frontendPid, $s.backendPid)) {
      if ($id -and (Test-ProcessAlive $id)) { $pids += [int]$id }
    }
    # A reused backend may have had no PID when the state was written; resolve
    # it by port now (works even when the listener is invisible to netstat).
    if ($s.backendPort -and (Test-OurBackend ([int]$s.backendPort))) {
      $guess = Get-ListenerPid ([int]$s.backendPort)
      if ($guess) { $pids += [int]$guess }
    }
  }
  foreach ($id in ($pids | Select-Object -Unique)) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$id" -ErrorAction SilentlyContinue
    if ($proc) {
      Write-Host ('  stopping {0} PID {1}' -f $proc.Name, $id)
      Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
    }
  }

  # Fallback: match leftovers by command line.
  $tunnelPort = if ($s) { [int]$s.frontendPort } else { 3100 }
  $others = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessId -ne $PID -and (
      ($_.Name -eq 'python.exe' -and $_.CommandLine -match 'serve_backend\.py') -or
      ($_.Name -eq 'node.exe' -and $_.CommandLine -match 'bot11-web' -and $_.CommandLine -match 'next') -or
      ($_.Name -eq 'cloudflared.exe' -and $_.CommandLine -match ('127\.0\.0\.1:{0}|localhost:{0}' -f $tunnelPort)) -or
      ($_.Name -match 'powershell|pwsh' -and $_.CommandLine -match 'stack\.ps1' -and $_.CommandLine -notmatch '\-Stop') -or
      ($_.Name -match 'powershell|pwsh' -and $_.CommandLine -match 'show-link\.ps1')
    )
  }
  foreach ($proc in $others) {
    Write-Host ('  stopping {0} PID {1}' -f $proc.Name, $proc.ProcessId)
    Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
  }

  Remove-Item $script:statusPath -Force -ErrorAction SilentlyContinue
  Remove-Item $script:urlPath -Force -ErrorAction SilentlyContinue
  Write-Host 'Done.' -ForegroundColor Green
}

# ---------------------------------------------------------------------------
#  -Status / -Stop / -Start shortcuts
# ---------------------------------------------------------------------------
if ($Status) { Show-StackStatus; exit 0 }
if ($Stop) { Stop-Stack; exit 0 }

function Test-SupervisorRunning {
  $s = Read-State
  if (-not $s) { return $false }
  if (-not (Test-ProcessAlive $s.supervisorPid)) { return $false }
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($s.supervisorPid)" -ErrorAction SilentlyContinue
  if (-not $proc) { return $false }
  return ([string]$proc.CommandLine -match 'stack\.ps1')
}

if ($Start) {
  if (Test-SupervisorRunning) {
    $s = Read-State
    if ($s.publicUrl) {
      Write-Host ('Already running. Public link: ' + $s.publicUrl) -ForegroundColor Green
    } else {
      Write-Host 'Already running; the tunnel link is still being created.' -ForegroundColor Yellow
    }
    if (-not $NoLinkWindow -and -not (Get-LinkWindowPid)) {
      Start-LinkWindow | Out-Null
    }
    exit 0
  }

  $argParts = @(
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden',
    '-File', ('"{0}"' -f $PSCommandPath),
    '-BackendPort', $BackendPort, '-FrontendPort', $FrontendPort, '-Auto'
  )
  if ($Dev) { $argParts += '-Dev' }
  if ($NoTunnel) { $argParts += '-NoTunnel' }
  if ($NoLinkWindow) { $argParts += '-NoLinkWindow' }
  Start-Process -FilePath 'powershell.exe' -ArgumentList ($argParts -join ' ') -WindowStyle Hidden | Out-Null
  Write-Host 'Starting Dangme Kannelo ... a link window will open with the public URL.' -ForegroundColor Cyan
  exit 0
}

# ---------------------------------------------------------------------------
#  Supervisor
# ---------------------------------------------------------------------------
$mutex = New-Object System.Threading.Mutex($false, 'Local\DangmeKanneloStackSupervisor')
$ownsMutex = $false
try {
  $ownsMutex = $mutex.WaitOne(0)
} catch [System.Threading.AbandonedMutexException] {
  $ownsMutex = $true
}
if (-not $ownsMutex) {
  Write-Log 'Another supervisor is already running - exiting'
  exit 0
}

Write-Log '============================================================'
Write-Log 'Dangme Kannelo supervisor starting'
Write-Log "Root: $script:root"

try {
  # --- link window first, so the user sees progress immediately --------------
  $script:state.linkPid = Start-LinkWindow

  # --- pick ports ------------------------------------------------------------
  $backendSel = Select-ServicePort -Preferred $BackendPort -Kind 'backend'
  $script:state.backendPort = $backendSel.Port
  $script:state.backendReused = $backendSel.Reuse

  $frontendSel = Select-ServicePort -Preferred $FrontendPort -Kind 'frontend'
  $script:state.frontendPort = $frontendSel.Port
  $script:state.frontendReused = $frontendSel.Reuse
  $script:state.lanUrl = 'http://{0}:{1}' -f (Get-LanIp), $script:state.frontendPort
  Save-State

  # --- backend ---------------------------------------------------------------
  if ($backendSel.Reuse) {
    $script:state.backendPid = Get-ListenerPid $backendSel.Port
    $script:state.backendHealthy = $true
  } else {
    $p = Start-Backend $backendSel.Port
    $script:state.backendPid = $p.Id
    $script:state.backendHealthy = $false
  }

  # --- frontend --------------------------------------------------------------
  if ($frontendSel.Reuse) {
    $script:state.frontendPid = Get-ListenerPid $frontendSel.Port
    $script:state.frontendHealthy = $true
  } else {
    if (-not $script:devMode -and (Test-BuildStale)) {
      Invoke-FrontendBuild
    }
    $p = Start-Frontend $frontendSel.Port $script:state.backendPort
    $script:state.frontendPid = $p.Id
    $script:state.frontendHealthy = $false
  }

  # --- tunnel ----------------------------------------------------------------
  $tunnel = Start-Tunnel $script:state.frontendPort
  if ($tunnel.Process) { $script:state.tunnelPid = $tunnel.Process.Id }
  if ($tunnel.Url) {
    $script:state.publicUrl = $tunnel.Url
    $script:state.tunnelHealthy = $true
    try { Set-Clipboard -Value $tunnel.Url -ErrorAction SilentlyContinue } catch { }
  }
  Save-State

  # --- wait for services -----------------------------------------------------
  if (-not $script:state.frontendHealthy) {
    $script:state.frontendHealthy = Wait-FrontendHealthy 180
    if (-not $script:state.frontendHealthy) { Write-Log 'Frontend did not become ready in 180s' 'ERROR' }
  }
  if (-not $script:state.backendHealthy) {
    $script:state.backendHealthy = Wait-BackendHealthy 240
    if (-not $script:state.backendHealthy) { Write-Log 'Backend did not become ready in 240s' 'ERROR' }
  }
  if (-not $script:state.publicUrl) {
    $script:state.publicUrl = Read-TunnelUrl
    $script:state.tunnelHealthy = [bool]$script:state.publicUrl
    if ($script:state.publicUrl) {
      try { Set-Clipboard -Value $script:state.publicUrl -ErrorAction SilentlyContinue } catch { }
    }
  }
  Save-State

  $summary = 'Stack is up: backend {0}, frontend {1}, public {2}' -f `
    $script:state.backendPort, $script:state.frontendPort, $(if ($script:state.publicUrl) { $script:state.publicUrl } else { '(no tunnel URL yet)' })
  Write-Log $summary

  # --- monitor loop ----------------------------------------------------------
  $backendMisses = 0
  $frontendMisses = 0
  $tunnelMisses = 0

  while ($true) {
    try {
      # Backend. A "reused" instance may not be visible to netstat (machine
      # quirk), so liveness is judged by its /health endpoint, not by PID.
      $restartBackend = $false
      if (-not $script:state.backendReused -and -not (Test-ProcessAlive $script:state.backendPid)) {
        Write-Log 'Backend process is gone' 'WARN'
        $restartBackend = $true
      } elseif (-not (Test-OurBackend $script:state.backendPort)) {
        $backendMisses++
        if ($backendMisses -ge 3) {
          Write-Log "Backend failed $backendMisses health checks" 'WARN'
          $restartBackend = $true
        }
      } else {
        $script:state.backendHealthy = $true
        $backendMisses = 0
        if ($script:state.backendReused -and -not $script:state.backendPid) {
          $script:state.backendPid = Get-ListenerPid $script:state.backendPort
        }
      }
      if ($restartBackend) {
        Restart-Backend
        $backendMisses = 0
      }

      # Frontend (same reuse-by-health rule).
      $restartFrontend = $false
      if (-not $script:state.frontendReused -and -not (Test-ProcessAlive $script:state.frontendPid)) {
        Write-Log 'Frontend process is gone' 'WARN'
        $restartFrontend = $true
      } elseif (-not (Test-OurFrontend $script:state.frontendPort)) {
        $frontendMisses++
        if ($frontendMisses -ge 5) {
          Write-Log "Frontend failed $frontendMisses health checks" 'WARN'
          $restartFrontend = $true
        }
      } else {
        $script:state.frontendHealthy = $true
        $frontendMisses = 0
        if ($script:state.frontendReused -and -not $script:state.frontendPid) {
          $script:state.frontendPid = Get-ListenerPid $script:state.frontendPort
        }
      }
      if ($restartFrontend) {
        Restart-Frontend
        $frontendMisses = 0
      }

      # Tunnel
      if (-not $NoTunnel) {
        if (-not (Test-ProcessAlive $script:state.tunnelPid)) {
          Write-Log 'Tunnel process is gone' 'WARN'
          Restart-Tunnel
          $tunnelMisses = 0
        } else {
          if (-not $script:state.publicUrl) {
            $script:state.publicUrl = Read-TunnelUrl
            if ($script:state.publicUrl) {
              $script:state.tunnelHealthy = $true
              try { Set-Clipboard -Value $script:state.publicUrl -ErrorAction SilentlyContinue } catch { }
              Write-Log "Tunnel URL: $($script:state.publicUrl)"
            }
          } else {
            $tunnelMisses = 0
            $script:state.tunnelHealthy = $true
          }
        }
      }

      Ensure-LinkWindow
      Save-State
    } catch {
      Write-Log "Supervisor loop error: $($_.Exception.Message)" 'ERROR'
    }

    Start-Sleep -Seconds 5
  }
} catch {
  Write-Log "FATAL: $($_.Exception.Message)" 'ERROR'
  Write-Log $_.ScriptStackTrace 'ERROR'
  $script:state.note = "supervisor stopped: $($_.Exception.Message)"
  Save-State
  if (-not $Auto) { Read-Host 'Press Enter to close' | Out-Null }
  exit 1
} finally {
  if ($ownsMutex) { try { $mutex.ReleaseMutex() } catch { } }
}
