$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
Set-Location $repo
function Step($name, [scriptblock]$command) {
    Write-Host $name
    & $command
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
Step 'Type check' { npm.cmd run check }
Step 'Lint' { npm.cmd run lint }
Step 'Compose configuration' { docker compose config --quiet }
Step 'Isolated stack' { docker compose up -d --build --wait }
Step 'Synthetic seed' { docker compose --profile demo run --rm seed }
Step 'PostgreSQL / API' { docker compose -f compose.yaml -f compose.test.yaml run -T --rm --no-deps api npm test -- --configLoader runner --no-cache test/operations.test.ts test/incidents.test.ts }
Step 'Python' { docker compose exec -T planning python -m pytest -q -s -p no:cacheprovider services/test_analysis.py }
Step 'React' { npm.cmd test -- test/ui.test.tsx }
Step 'Browser' { npm.cmd run test:browser }
