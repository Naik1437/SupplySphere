# Operations and release

## Local and hosted configuration

Use `docker compose` in this workspace. PostgreSQL, Redis, the worker, Express, both Python services and Next.js are on the project network. The local gateway alone publishes port 8115 on loopback. Production adds Caddy DNS and HTTPS, secure cookies, restart policies and certificate storage. Set APP_DOMAIN to the verified host and point its DNS to that host before enabling the overlay. Use separate authorized staging and production hosts and independent environment secrets. Configure GitHub's production Environment to require an independent reviewer and prevent self-review. The checked-in workflow alone does not grant or demonstrate approval.

PostgreSQL is private. Migrations use a separate schema owner credential. Runtime uses the DML account. Keep the host environment file outside the source checkout, use a strong app/database credential, and do not seed synthetic demo accounts on a production host. Provision real scoped users through a controlled administrative import. The host deploy script builds before migration and captures a pre-migration backup. Restore into a fresh database to verify schema, records and ledger balances before any recovery cutover.

```powershell
Get-Content -Raw ops/backup-restore.sh | docker compose exec -T db sh -c "tr -d '\r' | sh"
```

In PowerShell, use `Get-Content -Raw ops/backup-restore.sh | docker compose exec -T db sh -s`. The drill uses a separate database and drops it when done. It prints aggregate lot totals and mismatch count only. Schedule encrypted backups to storage authorized for the deployment and test restoration; no backup copy should be published as evidence.

## Monitoring and response

Use `docker compose ps` and `GET /api/v1/ready` for startup and DB health. Inspect the protected metrics endpoint on the API network for response codes, and use request IDs to connect response and server logs. Failed outbox events show in the finance dashboard. Diagnose the reason before requesting a retry. Stock reconciliation compares current on-hand and reserved counts with signed ledger totals. A stock adjustment needs a reason and records the actor; do not rewrite stock history.

## Provider boundary

The supplier endpoint is an intentional mock. A valid supplier event requires an HMAC of the timestamp and original raw JSON, an authorized supplier ID, and a unique event UUID. CSV and EDI-like supplier exchange validates all rows before the transaction. Local barcode and QR lookup accepts scanners that type codes and supports photo decode when the browser provides BarcodeDetector.

The shipping module only looks up existing EasyPost test trackers and checks the reported mode. It requires an authorized test API key and existing tracker. Production credentials and label purchases are outside this project. See [EasyPost authentication](https://docs.easypost.com/docs/authentication) and [tracker documentation](https://docs.easypost.com/docs/trackers).
