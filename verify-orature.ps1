# Orature local pre-deploy checks.
#
# Run from anywhere:
#   powershell -ExecutionPolicy Bypass -File .\verify-orature.ps1
#
# Skip the ~2 minute Next.js production build:
#   powershell -ExecutionPolicy Bypass -File .\verify-orature.ps1 -SkipBuild

[CmdletBinding()]
param(
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
Set-Location $root

Write-Host "Orature pre-deploy verification" -ForegroundColor Cyan
Write-Host "Repo: $root"

Write-Host ""
Write-Host "== 1/5 Python syntax ==" -ForegroundColor Cyan
& py -3.9 -m py_compile app.py routes.py orature_routes.py audit_orature.py
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAILED: Python syntax check" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "== 2/5 Backend tests ==" -ForegroundColor Cyan
& py -3.9 -m pytest tests -q
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAILED: pytest" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "== 3/5 Orature audit ==" -ForegroundColor Cyan
& py -3.9 audit_orature.py
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAILED: audit_orature.py" -ForegroundColor Red
    exit 1
}

Push-Location (Join-Path $root "bot11-web")
try {
    Write-Host ""
    Write-Host "== 4/5 TypeScript ==" -ForegroundColor Cyan
    & npx.cmd tsc --noEmit
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: TypeScript" -ForegroundColor Red
        exit 1
    }

    if ($SkipBuild) {
        Write-Host ""
        Write-Host "== 5/5 Next build skipped (-SkipBuild) ==" -ForegroundColor Yellow
    } else {
        Write-Host ""
        Write-Host "== 5/5 Next production build ==" -ForegroundColor Cyan
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) {
            Write-Host "FAILED: Next build" -ForegroundColor Red
            exit 1
        }
    }
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "All Orature pre-deploy checks passed." -ForegroundColor Green
