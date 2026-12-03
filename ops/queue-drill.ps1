$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function AssertNative { if ($LASTEXITCODE -ne 0) { throw "Docker command failed ($LASTEXITCODE)" } }
function Db([string]$statement) {
    $statement | docker compose exec -T db psql -XAt -v ON_ERROR_STOP=1 -U supply_admin -d supplysphere
    AssertNative
}
$event = [guid]::NewGuid().ToString()
docker compose stop worker
AssertNative
try {
    Db "INSERT INTO `"Outbox`" (id,kind,ref) SELECT '$event','work-released',id FROM `"WorkOrder`" WHERE status='COMPLETE' ORDER BY `"createdAt`" DESC LIMIT 1;"
    $initial = Db "SELECT status FROM `"Outbox`" WHERE id='$event';"
    if ($initial -ne 'PENDING') { throw "Expected PENDING but saw $initial" }
    Write-Host "Queue incident $event detected: publisher stopped, database outbox state PENDING."
} finally {
    docker compose start worker
    AssertNative
}
$until = (Get-Date).AddSeconds(30)
do {
    Start-Sleep -Milliseconds 700
    $state = Db "SELECT status FROM `"Outbox`" WHERE id='$event';"
} while ($state -ne 'DONE' -and (Get-Date) -lt $until)
if ($state -ne 'DONE') { throw 'Recovered publisher did not process the queued event.' }
$audits = Db "SELECT count(*) FROM `"Audit`" WHERE action='JOB_PROCESSED' AND details->>'eventId'='$event';"
if ($audits -ne '1') { throw "Expected one audit but found $audits" }
Write-Host "Worker restarted; the durable event reached DONE with exactly one processing audit."
