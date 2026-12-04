# SupplySphere

Procurement, Warehouse, Production Planning & Quality Management Platform · Project 15 · M. Nilya Naik

SupplySphere handles supplier orders, goods receipt, inventory, production planning, work orders, quality and dispatch. PostgreSQL records business state and movement history. The browser uses the same origin for Next.js and the Express API. Planning and analytics each run as a separate FastAPI process. A BullMQ worker processes durable outbox events.

## Live cloud demonstration

- [SupplySphere hosted demo](https://supplysphere-portfolio-demo.onrender.com/)
- [API readiness](https://supplysphere-portfolio-demo.onrender.com/api/v1/ready)
- [Exact deployed revision verification and recovery evidence](evidence/cloud-demo-20261204.md)

- [CI verification on the merged main revision](https://github.com/Naik1437/SupplySphere/actions/runs/47277885156)
- [Hosted demo image CI](https://github.com/Naik1437/SupplySphere/actions/runs/47277885142)

**Deployment status (4 December 2026):** The free Render service is connected to `main`, but automatic deployment is currently **disabled**. A previous GitHub-triggered deployment of [`91d6c61`](https://github.com/Naik1437/SupplySphere/commit/91d6c61e0b2dbd5ed5202d435c9869fc33bb21f6) succeeded; Render currently reports a manually selected [`2ec86af`](https://github.com/Naik1437/SupplySphere/commit/2ec86afdc941b824515d557e5ec2908d48208c4a) as live. This is historical evidence of automatic CD, not a claim that automatic deployment is currently enabled or that the latest `main` commit is deployed. See [current GitHub Actions](https://github.com/Naik1437/SupplySphere/actions).

Free Render service with Neon PostgreSQL, synthetic data, and external TLS Aiven Valkey, as documented in the [hosted worker and monitoring evidence](https://github.com/Naik1437/SupplySphere/blob/2ec86afdc941b824515d557e5ec2908d48208c4a/evidence/a14-valkey-live-20261204.md); the free instance may sleep. Managed Valkey recovery and sustained availability remain unverified. Demo credentials are supplied privately, never committed. This is a preview, not the approval-gated production release.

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
| Procurement | Create and update suppliers, create purchase orders, inspect mock lead time, rotate a supplier's webhook signing secret, import and export supplier records |
| Supplier | Review and acknowledge your own orders |
| Warehouse | Receive purchases, inspect lots and stock movements, adjust raw stock, scan codes |
| Planning | Create BOM revisions and calculate material, reorder, forecast and capacity requirements for a need-by day, with suggested orders and lateness |
| Work orders | Create, reserve, release, issue (with actual quantities), report downtime with a reason and receive finished output with scrap, as permitted by role |
| Quality | Inspect batches and record hold or release |
| Dispatch | View readiness, trace batches, dispatch released output and look up test tracker status |
| Executive | Review supplier, inventory, yield, fulfillment and downtime metrics for a reporting window, approve purchases and inspect worker events |

## Verify

```powershell
npm.cmd ci
node node_modules/prisma/build/index.js generate
powershell -ExecutionPolicy Bypass -File scripts/verify.ps1
```

`scripts/verify.ps1` runs migration-order and type checks, lint (TypeScript and Python), Compose validation, the full build, the schema-drift check, the seed, the API/unit/UI suites against real PostgreSQL, Redis and BullMQ inside the test image, pytest, the browser suite and the Newman collection. Individual pieces:

```powershell
npm.cmd run test:unit                       # pure rules, limits, integrations, forms, lifecycle, contracts (no database)
npm.cmd test -- test/ui.test.tsx test/ui.workspaces.test.tsx   # React component and workflow tests
docker compose -f compose.yaml -f compose.test.yaml run -T --build --rm --no-deps api npm run test:coverage   # everything, with coverage
node scripts/postman.mjs                    # 32 requests against the running stack
powershell -ExecutionPolicy Bypass -File ops/queue-drill.ps1
bash ops/shutdown-drill.sh
bash ops/schema-drift.sh
Get-Content -Raw ops/backup-restore.sh | docker compose exec -T db sh -s
```

The API suites require the supplied synthetic seed and add synthetic purchase and production records. The browser suite uses Edge on Windows and Chromium on Linux. On Linux install the browser with `npx playwright install --with-deps chromium`. Use `PLAYWRIGHT_CHROMIUM=1` to select installed Playwright Chromium on Windows. The queue drill requires a completed work order from a test or a demo run. Coverage is written under `coverage/` (ignored by Git); the measured totals are in [evidence/coverage-summary.json](evidence/coverage-summary.json).

## Source and evidence

- [Architecture, ERD and service flow](docs/architecture.md)
- [Operational procedures, integration scope and release gates](docs/operations.md)
- [Incident drills and recovery](docs/incidents.md)
- [OpenAPI contract](docs/api/openapi.json) and [Postman collection](docs/api/SupplySphere.postman_collection.json)
- [Contributing, ownership and migration rules](CONTRIBUTING.md) and the GitHub ruleset files in `.github/rulesets/` (main and release-tag rulesets active; independent review pending)
- [Project status](PROJECT_STATUS.md), [assessment matrix](ASSESSMENT_MATRIX.md), and [requirement matrix](REQUIREMENTS_MATRIX.csv)

Local startup and testing are independent of GitHub publishing and cloud release. The shipping provider test depends on an existing authorized EasyPost test credential and tracker ID. The supplier API intentionally uses the protected mock documented above.
