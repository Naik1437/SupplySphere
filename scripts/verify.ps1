$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
Set-Location $repo
function Step($name, [scriptblock]$command) {
    Write-Host $name
    & $command
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
Step 'Migration order' { node scripts/check-migrations.mjs }
Step 'Type check' { npm.cmd run check }
Step 'Lint' { npm.cmd run lint }
Step 'Python lint' { python -m ruff check services --config services/ruff.toml }
Step 'Compose configuration' { docker compose config --quiet }
Step 'Compose boundaries' { node scripts/check-compose.mjs }
Step 'Isolated stack' { docker compose up -d --build --wait }
Step 'Schema matches migrations' { bash ops/schema-drift.sh }
Step 'Synthetic seed' { docker compose --profile demo run --rm seed }
Step 'PostgreSQL / API' { docker compose -f compose.yaml -f compose.test.yaml run -T --build --rm --no-deps api npm test -- --configLoader runner --no-cache test/operations.test.ts test/incidents.test.ts test/hardening.test.ts test/workflow.test.ts test/unit }
Step 'Python' { docker compose exec -T planning python -m pytest -q -s -p no:cacheprovider services/test_analysis.py }
Step 'Unit and React (local)' { npm.cmd test -- test/unit test/ui.test.tsx test/ui.workspaces.test.tsx }
Step 'Browser' { npm.cmd run test:browser }
Step 'API collection' { node scripts/postman.mjs }
