# Sets Sentry DSNs on staging (Render API + Vercel web) from the PO handoff files.
# Dry run by default; pass -Apply to write. Values are never printed.
param([switch]$Apply)

. "$PSScriptRoot\lib.ps1"

$apiDsn = Read-HandoffValue 'sentry_api_dsn.txt'
$webDsnPath = Get-HandoffPath 'sentry_web_dsn.txt'
$webDsn = if (Test-Path $webDsnPath) { (Get-Content $webDsnPath -Raw).Trim() } else { '' }

if (-not $apiDsn.StartsWith('https://')) { throw 'sentry_api_dsn.txt does not look like a DSN.' }
if ($webDsn -and -not $webDsn.StartsWith('https://')) { throw 'sentry_web_dsn.txt does not look like a DSN.' }

if (-not $Apply) {
  $targets = @('Render: SENTRY_DSN')
  if ($webDsn) { $targets += 'Vercel: NEXT_PUBLIC_SENTRY_DSN' }
  Show-Plan 'Sentry -> staging' $targets
  exit 0
}

Set-RenderEnv -ServiceId $RenderStagingService -Key 'SENTRY_DSN' -Value $apiDsn | Out-Null
Write-Host '  [SET] Render SENTRY_DSN'
if ($webDsn) {
  Set-VercelEnv -ProjectId $VercelWebProject -Key 'NEXT_PUBLIC_SENTRY_DSN' -Value $webDsn | Out-Null
  Write-Host '  [SET] Vercel NEXT_PUBLIC_SENTRY_DSN'
} else {
  Write-Host '  [SKIP] Vercel NEXT_PUBLIC_SENTRY_DSN (sentry_web_dsn.txt missing)'
}
Write-Host 'Sentry DSNs set. A redeploy is required before events appear.'
