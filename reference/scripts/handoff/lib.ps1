# Shared helpers for the PO handoff scripts.
# Rule: never print, log, or persist a secret value outside the target platform.

$ErrorActionPreference = "Stop"

$HandoffDir = Join-Path $env:USERPROFILE '.secrets\dangme'
$RenderLegacyService = 'srv-dc31v1rl550s73cina4g'
$RenderStagingService = 'srv-dc332te7bikc73btigc0'
$VercelTeam = 'team_42CKrpiBHsZdgDvcGdPRSCMx'
$VercelWebProject = 'prj_gKUc6UYgbQVuOiXDp4WYdxWPfout'

function Get-HandoffPath {
  param([Parameter(Mandatory = $true)][string]$Name)
  return Join-Path $HandoffDir $Name
}

function Read-HandoffValue {
  param([Parameter(Mandatory = $true)][string]$Name)
  $path = Get-HandoffPath $Name
  if (-not (Test-Path $path)) { throw "Missing handoff file: $path" }
  $value = (Get-Content $path -Raw).Trim()
  if ([string]::IsNullOrWhiteSpace($value)) { throw "Empty handoff file: $path" }
  return $value
}

function Get-GmailOAuthFile {
  # Written by scripts/gmail_oauth.py in the repo root; gitignored.
  $repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
  return Join-Path $repo '.secrets\gmail_oauth.json'
}

function Set-RenderEnv {
  param(
    [Parameter(Mandatory = $true)][string]$ServiceId,
    [Parameter(Mandatory = $true)][string]$Key,
    [Parameter(Mandatory = $true)][string]$Value
  )
  $token = [Environment]::GetEnvironmentVariable('RENDER_API_KEY', 'User')
  if (-not $token) { throw 'RENDER_API_KEY (user environment variable) is missing.' }
  $uri = "https://api.render.com/v1/services/$ServiceId/env-vars/$Key"
  $json = @{ value = $Value } | ConvertTo-Json -Compress
  try {
    Invoke-WebRequest -UseBasicParsing -Uri $uri -Method Put -Headers @{ Authorization = "Bearer $token"; Accept = 'application/json' } -ContentType 'application/json' -Body $json -ErrorAction Stop | Out-Null
    return $true
  } catch {
    $code = $null
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    # Do not echo $_.ErrorDetails.Message: it may contain the submitted value.
    throw "Render env '$Key' failed (HTTP $code). No value was printed."
  }
}

function Set-VercelEnv {
  param(
    [Parameter(Mandatory = $true)][string]$ProjectId,
    [Parameter(Mandatory = $true)][string]$Key,
    [Parameter(Mandatory = $true)][string]$Value,
    [string[]]$Targets = @('production', 'preview', 'development')
  )
  $authPath = Join-Path $env:APPDATA 'com.vercel.cli\Data\auth.json'
  if (-not (Test-Path $authPath)) { throw 'Vercel CLI is not authenticated (auth.json missing).' }
  # Use `vercel api` (CLI auth) instead of REST+auth.json token (403 in practice)
  # and instead of `vercel env add` (blocks NEXT_PUBLIC_* names). Body goes via stdin.
  $body = @{ key = $Key; value = $Value; type = 'encrypted'; target = $Targets } | ConvertTo-Json -Compress -Depth 4
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $out = $body | & vercel api "/v10/projects/$ProjectId/env?upsert=true&teamId=$VercelTeam" --input - -X POST --silent 2>&1 | Out-String
    $exit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
  if ($exit -ne 0) {
    # Do not echo $out: it may include the submitted value.
    throw "Vercel env '$Key' failed (exit $exit). No value was printed."
  }
  return $true
}

function Show-Plan {
  param([string]$Title, [string[]]$Targets)
  Write-Host $Title
  $Targets | ForEach-Object { Write-Host "  [would set] $_" }
  Write-Host 'Dry run only. Re-run with -Apply to write the values.'
}
