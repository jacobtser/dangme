# Reports which PO handoff files exist. Never prints their contents.
param()

. "$PSScriptRoot\lib.ps1"

$files = @(
  'clerk_publishable_key.txt',
  'clerk_secret_key.txt',
  'neon_api_key.txt',
  'sentry_api_dsn.txt',
  'sentry_web_dsn.txt',
  'r2_staging.json',
  'doppler_stg.token',
  'doppler_prd.token',
  'google-service-account.json'
)

Write-Host "Handoff folder: $HandoffDir"
foreach ($name in $files) {
  $state = if (Test-Path (Get-HandoffPath $name)) { 'PRESENT' } else { 'MISSING' }
  Write-Host ("[{0}] {1}" -f $state, $name)
}

$gmail = Get-GmailOAuthFile
$gmailState = if (Test-Path $gmail) { 'PRESENT' } else { 'MISSING' }
Write-Host ("[{0}] .secrets\gmail_oauth.json (repo root)" -f $gmailState)

$renderToken = [Environment]::GetEnvironmentVariable('RENDER_API_KEY', 'User')
Write-Host ("[{0}] RENDER_API_KEY (user env)" -f $(if ($renderToken) { 'PRESENT' } else { 'MISSING' }))
$vercelAuth = Join-Path $env:APPDATA 'com.vercel.cli\Data\auth.json'
Write-Host ("[{0}] Vercel CLI auth" -f $(if (Test-Path $vercelAuth) { 'PRESENT' } else { 'MISSING' }))

Write-Host ''
Write-Host 'Readiness groups:'
Write-Host ('  Clerk:  ' + $(if ((Test-Path (Get-HandoffPath 'clerk_publishable_key.txt')) -and (Test-Path (Get-HandoffPath 'clerk_secret_key.txt'))) { 'READY' } else { 'waiting' }))
Write-Host ('  Gmail:  ' + $(if (Test-Path $gmail) { 'READY' } else { 'waiting' }))
Write-Host ('  Neon:   ' + $(if (Test-Path (Get-HandoffPath 'neon_api_key.txt')) { 'READY' } else { 'waiting' }))
Write-Host ('  Sentry: ' + $(if (Test-Path (Get-HandoffPath 'sentry_api_dsn.txt')) { 'READY' } else { 'waiting' }))
