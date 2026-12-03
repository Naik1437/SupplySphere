$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
node scripts/init-env.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose up -d --build --wait
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose --profile demo run --rm seed
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
docker compose ps
