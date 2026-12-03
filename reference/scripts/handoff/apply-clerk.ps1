# Sets Clerk env vars on staging (Render API + Vercel web) from the PO handoff files.
# Dry run by default; pass -Apply to write. Values are never printed.
param([switch]$Apply)

. "$PSScriptRoot\lib.ps1"

$publishable = Read-HandoffValue 'clerk_publishable_key.txt'
$secret = Read-HandoffValue 'clerk_secret_key.txt'
if (-not $publishable.StartsWith('pk_')) { throw 'clerk_publishable_key.txt does not start with pk_.' }
if (-not $secret.StartsWith('sk_')) { throw 'clerk_secret_key.txt does not start with sk_.' }

if (-not $Apply) {
  Show-Plan 'Clerk -> Render dangme-api-staging + Vercel dangme-web' @(
    'Render: CLERK_SECRET_KEY',
    'Vercel: NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
    'Vercel: CLERK_SECRET_KEY'
  )
  exit 0
}

Set-RenderEnv -ServiceId $RenderStagingService -Key 'CLERK_SECRET_KEY' -Value $secret | Out-Null
Write-Host '  [SET] Render CLERK_SECRET_KEY'
Set-VercelEnv -ProjectId $VercelWebProject -Key 'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY' -Value $publishable | Out-Null
Write-Host '  [SET] Vercel NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'
Set-VercelEnv -ProjectId $VercelWebProject -Key 'CLERK_SECRET_KEY' -Value $secret | Out-Null
Write-Host '  [SET] Vercel CLERK_SECRET_KEY'
Write-Host 'Clerk env vars set. Code wiring and a redeploy are still required before sign-in works.'
