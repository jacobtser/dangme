param(
  [string]$ApiUrl = "https://dangme-api-staging.onrender.com",
  [string]$WebUrl = "https://dangme-web.vercel.app",
  [string]$LegacyApiUrl = "https://dangme-legacy-api.onrender.com",
  [string]$LegacyWebUrl = "https://dangme-kanelo.vercel.app",
  [switch]$SkipLegacy
)

$ErrorActionPreference = "Stop"
$results = [System.Collections.Generic.List[object]]::new()

function Record([string]$Name, [bool]$Ok, [string]$Detail) {
  $results.Add([pscustomobject]@{ Check = $Name; Result = $(if ($Ok) { "PASS" } else { "FAIL" }); Detail = $Detail })
  Write-Host ("[{0}] {1} - {2}" -f $(if ($Ok) { "PASS" } else { "FAIL" }), $Name, $Detail)
}

Write-Host "=== Phase 9 verification ==="
Write-Host "API:        $ApiUrl"
Write-Host "Web:        $WebUrl"
if (-not $SkipLegacy) {
  Write-Host "Legacy API: $LegacyApiUrl"
  Write-Host "Legacy web: $LegacyWebUrl"
}

# 1. Staging API health
try {
  $health = Invoke-RestMethod -Uri "$ApiUrl/health" -TimeoutSec 120
  Record "API /health" ($health.status -eq "ok") "status=$($health.status) env=$($health.environment) version=$($health.version)"
} catch {
  Record "API /health" $false $_.Exception.Message
}

# 2. Staging database + pgvector
try {
  $db = Invoke-RestMethod -Uri "$ApiUrl/health/db" -TimeoutSec 120
  Record "API /health/db" ($db.status -eq "ok" -and $db.pgvector) "status=$($db.status) pgvector=$($db.pgvector)"
} catch {
  Record "API /health/db" $false $_.Exception.Message
}

# 3. Idempotent job round trip (or auth enforcement when auth is required)
$key = "verify9-" + [guid]::NewGuid().ToString()
$headers = @{ "Idempotency-Key" = $key }
$job1 = $null
$authEnforced = $false
try {
  $job1 = Invoke-RestMethod -Uri "$ApiUrl/jobs/ping" -Method Post -Headers $headers -TimeoutSec 120
} catch {
  $msg = $_.Exception.Message
  $statusCode = $null
  try { $statusCode = [int]$_.Exception.Response.StatusCode } catch {}
  if ($statusCode -eq 401 -or $msg -match "\(401\)|Unauthorized") {
    $authEnforced = $true
    Record "Idempotent job" $true "auth enforced (401 expected without bearer token)"
  } else {
    Record "Idempotent job" $false $msg
  }
}
if (-not $authEnforced) {
  try {
    $job2 = Invoke-RestMethod -Uri "$ApiUrl/jobs/ping" -Method Post -Headers $headers -TimeoutSec 120
    $sameId = $job1.id -eq $job2.id
    $job = $job1
    for ($i = 0; $i -lt 20 -and $job.status -ne "succeeded"; $i++) {
      Start-Sleep -Seconds 2
      $job = Invoke-RestMethod -Uri "$ApiUrl/jobs/$($job1.id)" -TimeoutSec 60
    }
    Record "Idempotent job" ($sameId -and $job.status -eq "succeeded") "sameId=$sameId status=$($job.status)"
  } catch {
    Record "Idempotent job" $false $_.Exception.Message
  }
}

# 4. Staging web
try {
  $web = Invoke-WebRequest -UseBasicParsing -Uri "$WebUrl/en" -TimeoutSec 120
  $online = $web.Content -match "Online \(staging"
  Record "Web /en" ($web.StatusCode -eq 200 -and $online) "status=$($web.StatusCode) showsStaging=$online"
} catch {
  Record "Web /en" $false $_.Exception.Message
}

if (-not $SkipLegacy) {
  # 5. Legacy API health
  try {
    $legacy = Invoke-RestMethod -Uri "$LegacyApiUrl/health" -TimeoutSec 180
    Record "Legacy API /health" ($legacy.status -in @("ok", "healthy")) "status=$($legacy.status)"
  } catch {
    Record "Legacy API /health" $false $_.Exception.Message
  }

  # 6. Legacy web
  try {
    $lw = Invoke-WebRequest -UseBasicParsing -Uri $LegacyWebUrl -TimeoutSec 180
    Record "Legacy web /" ($lw.StatusCode -eq 200) "status=$($lw.StatusCode)"
  } catch {
    Record "Legacy web /" $false $_.Exception.Message
  }
}

$failed = @($results | Where-Object { $_.Result -eq "FAIL" })
Write-Host ""
$results | Format-Table -AutoSize | Out-String -Width 160 | Write-Host
if ($failed.Count -gt 0) {
  throw "$($failed.Count) check(s) failed."
}
Write-Host "PASS: all live surfaces healthy."
