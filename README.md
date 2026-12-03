# SupplySphere

Procurement, Warehouse, Production Planning & Quality Management Platform · Project 15 · M. Nilya Naik

SupplySphere handles supplier orders, goods receipt, inventory, production planning, work orders, quality and dispatch. PostgreSQL records business state and movement history. The browser uses the same origin for Next.js and the Express API. Planning and analytics each run as a separate FastAPI process. A BullMQ worker processes durable outbox events.

## Start the local workspace

Use Node 22, Docker Desktop with Docker Compose, and a browser. Run from this repository in PowerShell.

```powershell
node scripts/init-env.mjs
docker compose up -d --build --wait
docker compose --profile demo run --rm seed
docker compose ps --all
```

Open [SupplySphere](http://127.0.0.1:8115/), [Swagger UI](http://127.0.0.1:8115/api/v1/docs/), or [API readiness](http://127.0.0.1:8115/api/v1/ready). The migration service exits after applying ordered migrations. Eight long running services report health. The sole host port is the loopback gateway (8115). Set GATEWAY_PORT in the local environment file to use a different loopback port. The standalone toolchain can use web port 3115 and API port 4115 if configured for local debugging.

The six demo emails end in `@demo.supplysphere.test`. The prefixes are `procurement`, `supplier`, `warehouse`, `planner`, `quality`, and `finance`. Read the local generated password with `Select-String -Path .env -Pattern '^DEMO_PASSWORD='`. The seed also includes `supplier-alt`, `warehouse-alt`, and `finance-alt` for isolation checks. Keep the local environment file private. The seed command preserves existing orders and reuses existing demo account passwords.

| Workspace | Actions |
|---|---|
| Procurement | Create and update suppliers, create purchase orders, inspect mock lead time, import and export supplier records |
| Supplier | Review and acknowledge your own orders |
| Warehouse | Receive purchases, inspect lots and stock movements, adjust raw stock, scan codes |
| Planning | Create BOM revisions and calculate material, reorder, forecast and capacity requirements |
| Work orders | Create, reserve, release, issue, report downtime and receive finished output as permitted by role |
| Quality | Inspect batches and record hold or release |
| Dispatch | View readiness, trace batches, dispatch released output and look up test tracker status |
| Executive | Review supplier, inventory, yield, fulfillment and downtime metrics, approve purchases and inspect worker events |

## Verify

```powershell
npm.cmd ci
node node_modules/prisma/build/index.js generate
powershell -ExecutionPolicy Bypass -File scripts/verify.ps1
node scripts/postman.mjs
powershell -ExecutionPolicy Bypass -File ops/queue-drill.ps1
Get-Content -Raw ops/backup-restore.sh | docker compose exec -T db sh -s
```

The API suites require the supplied synthetic seed and add synthetic purchase and production records. The browser suite uses Edge on Windows and Chromium on Linux. On Linux install the browser with `npx playwright install --with-deps chromium`. Use `PLAYWRIGHT_CHROMIUM=1` to select installed Playwright Chromium on Windows. The queue drill requires a completed work order from a test or a demo run.

## Source and evidence

- [Architecture, ERD and service flow](docs/architecture.md)
- [Operational procedures, integration scope and release gates](docs/operations.md)
- [Incident drills and recovery](docs/incidents.md)
- [OpenAPI contract](docs/api/openapi.json) and [Postman collection](docs/api/SupplySphere.postman_collection.json)
- [Project status](PROJECT_STATUS.md), [assessment matrix](ASSESSMENT_MATRIX.md), and [requirement matrix](REQUIREMENTS_MATRIX.csv)

Local startup and testing are independent of GitHub publishing and cloud release. The shipping provider test depends on an existing authorized EasyPost test credential and tracker ID. The supplier API intentionally uses the protected mock documented above.
