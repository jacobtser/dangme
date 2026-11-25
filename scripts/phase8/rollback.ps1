param(
  [string]$ServiceId = "srv-dc332te7bikc73btigc0",
  [string]$DeployId = ""
)

$ErrorActionPreference = "Stop"
$key = [Environment]::GetEnvironmentVariable("RENDER_API_KEY", "User")
if (-not $key) { throw "RENDER_API_KEY is not set in the user environment." }
$headers = @{ Authorization = "Bearer $key"; Accept = "application/json" }

if (-not $DeployId) {
  Write-Host "Recent deploys for $ServiceId (newest first):"
  $deploys = Invoke-RestMethod -Uri "https://api.render.com/v1/services/$ServiceId/deploys?limit=10" -Headers $headers
  $deploys | ForEach-Object {
    $d = $_.deploy
    "  $($d.id)  $($d.status)  $($d.createdAt)  $($d.commit.id.Substring(0,7))"
  }
  Write-Host ""
  Write-Host "Rollback: rerun with -DeployId <id> to redeploy that commit,"
  Write-Host "or open https://dashboard.render.com/web/$ServiceId and click Redeploy."
  Write-Host "Vercel: Deployments -> previous successful production deployment -> Promote to Production."
  exit 0
}

$body = @{ deployId = $DeployId } | ConvertTo-Json
$r = Invoke-RestMethod -Uri "https://api.render.com/v1/services/$ServiceId/deploys" -Method Post -Headers $headers -Body $body -ContentType "application/json"
"Rollback deploy started: $($r.deploy.id) status=$($r.deploy.status)"
