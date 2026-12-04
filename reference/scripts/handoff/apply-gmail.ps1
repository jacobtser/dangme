# Sets GMAIL_* on the live legacy Render service from .secrets/gmail_oauth.json.
# Dry run by default; pass -Apply to write. Values are never printed.
param([switch]$Apply)

. "$PSScriptRoot\lib.ps1"

$path = Get-GmailOAuthFile
if (-not (Test-Path $path)) { throw "Missing $path. Run scripts/gmail_oauth.py first." }
$oauth = Get-Content $path -Raw | ConvertFrom-Json

$pairs = @(
  @{ Key = 'GMAIL_CLIENT_ID'; Value = $oauth.client_id },
  @{ Key = 'GMAIL_CLIENT_SECRET'; Value = $oauth.client_secret },
  @{ Key = 'GMAIL_REFRESH_TOKEN'; Value = $oauth.refresh_token }
)
foreach ($pair in $pairs) {
  if ([string]::IsNullOrWhiteSpace([string]$pair.Value)) { throw "gmail_oauth.json is missing $($pair.Key -replace '^GMAIL_','')" }
}

if (-not $Apply) {
  Show-Plan 'Gmail -> Render dangme-legacy-api' @('GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN')
  exit 0
}

foreach ($pair in $pairs) {
  Set-RenderEnv -ServiceId $RenderLegacyService -Key $pair.Key -Value $pair.Value | Out-Null
  Write-Host "  [SET] $($pair.Key)"
}
Write-Host 'Gmail env vars set. The PO must approve a manual deploy of dangme-legacy-api before test mail works.'
