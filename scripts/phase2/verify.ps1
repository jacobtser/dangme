param(
  [string]$ExpectedRevision = "14c1594ceb95"
)

$ErrorActionPreference = "Stop"
Push-Location (Join-Path $PSScriptRoot "..\..\apps\api")
try {
  if (-not $env:DATABASE_URL) { throw "Set DATABASE_URL for the target database first." }

  Write-Host "Alembic current revision"
  # Alembic logs to stderr; capture stdout only so it cannot become a NativeCommandError.
  $ErrorActionPreference = "Continue"
  $current = uv run alembic current | Out-String
  $alembicExit = $LASTEXITCODE
  $ErrorActionPreference = "Stop"
  Write-Host $current
  if ($alembicExit -ne 0) { throw "alembic current failed (exit $alembicExit)." }
  if ($current -notmatch $ExpectedRevision) { throw "Expected revision $ExpectedRevision is not applied." }

  Write-Host "pgvector extension"
  @'
import os
from urllib.parse import urlsplit, urlunsplit
import psycopg
u = os.environ["DATABASE_URL"].replace("postgresql+psycopg://", "postgresql://")
p = urlsplit(u)
with psycopg.connect(u) as conn:
    row = conn.execute("select extversion from pg_extension where extname = 'vector'").fetchone()
    if not row:
        raise SystemExit("pgvector is NOT installed")
    print("pgvector", row[0])
'@ | uv run python -
  if ($LASTEXITCODE -ne 0) { throw "pgvector check failed" }
  Write-Host "PASS: database revision and pgvector are correct."
}
finally {
  Pop-Location
}
