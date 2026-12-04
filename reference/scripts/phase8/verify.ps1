param(
  [string]$ApiUrl = "https://dangme-api-staging.onrender.com",
  [string]$WebUrl = "https://dangme-web.vercel.app"
)

$ErrorActionPreference = "Stop"

Write-Host "API health: $ApiUrl/health"
$health = Invoke-RestMethod -Uri "$ApiUrl/health" -TimeoutSec 120
if ($health.status -ne "ok") { throw "API health failed: $($health | ConvertTo-Json -Compress)" }
if ($health.environment -ne "staging") { throw "Expected staging, got $($health.environment)" }

Write-Host "Database + pgvector: $ApiUrl/health/db"
$db = Invoke-RestMethod -Uri "$ApiUrl/health/db" -TimeoutSec 120
if ($db.status -ne "ok" -or -not $db.pgvector) { throw "DB check failed: $($db | ConvertTo-Json -Compress)" }

Write-Host "Idempotent job round trip"
$key = "verify-" + [guid]::NewGuid().ToString()
$headers = @{ "Idempotency-Key" = $key }
$job1 = Invoke-RestMethod -Uri "$ApiUrl/jobs/ping" -Method Post -Headers $headers -TimeoutSec 120
$job2 = Invoke-RestMethod -Uri "$ApiUrl/jobs/ping" -Method Post -Headers $headers -TimeoutSec 120
if ($job1.id -ne $job2.id) { throw "Idempotency failed: two different job ids" }

$job = $job1
for ($i = 0; $i -lt 15 -and $job.status -ne "succeeded"; $i++) {
  Start-Sleep -Seconds 2
  $job = Invoke-RestMethod -Uri "$ApiUrl/jobs/$($job1.id)" -TimeoutSec 60
}
if ($job.status -ne "succeeded") { throw "Job did not succeed: $($job.status) $($job.error)" }

Write-Host "Web app: $WebUrl/en"
$web = Invoke-WebRequest -UseBasicParsing -Uri "$WebUrl/en" -TimeoutSec 120
if ($web.StatusCode -ne 200) { throw "Web returned $($web.StatusCode)" }
if ($web.Content -notmatch "Online \(staging") { throw "Web page does not show the staging API status" }

Write-Host "PASS: staging API, database, worker path, and web are healthy."
