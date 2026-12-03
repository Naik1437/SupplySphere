# API contracts

Use the local gateway at http://127.0.0.1:8115/api/v1. [Swagger UI](http://127.0.0.1:8115/api/v1/docs/) exposes the running routes, request schemas, auth and error structure. The [OpenAPI file](openapi.json) matches the same route definitions. The [Postman collection](SupplySphere.postman_collection.json) advances a synthetic purchase and batch through the scoped roles.

## Shared behavior

Sign in at `POST /auth/login` with email and password. Repeated failures lock the sign-in (429 with `Retry-After`); every endpoint also has a per-address and per-user rate limit. Use the returned access token in the Authorization bearer header. `POST /auth/refresh` uses the HttpOnly cookie and rotates within the session family. Reusing a spent refresh token revokes the family. `POST /auth/logout` revokes the family and clears the cookie.

A successful reply includes `data` and `meta.requestId`. Lists also return offset, limit and the number returned. Lists with a workflow status accept `status`, such as `/purchase-orders?limit=12&offset=0&status=APPROVED`. Expect a safe error object containing `code`, `message`, and `requestId`. Validation may include field details. A 404 can indicate a record outside your authorized scope. A 409 indicates a state or data conflict. A 422 indicates invalid input. A 503 can indicate a temporarily unavailable service.

Send a new UUID in `Idempotency-Key` with each business mutation. Retry the same operation with the exact same key and payload. Changing the resource or payload with that key produces a 409. A successful replay returns the original result and makes no additional database writes.

| Area | Read | Write and role | Key state rule |
|---|---|---|---|
| Suppliers | `GET /suppliers` | `POST /suppliers` as procurement; `POST /suppliers/{id}/webhook-key/rotate` returns a new signing secret once and is not idempotent | Scope by plant. Supplier users see only their supplier account. |
| Purchasing | `GET /purchase-orders` | Create as procurement, approve as finance, acknowledge as the owning supplier | Approval enforces the per-account amount limit. |
| Receiving | `GET /receipts` | `POST /receipts` as warehouse | Receive acknowledged or partial lines within outstanding quantity. Accepted receipts create one raw lot. |
| Inventory | `GET /inventory`, `/ledger`, `/inventory/reconciliation` | `POST /inventory/adjustments` as warehouse | Raw stock changes require a reason and preserve existing reservations. |
| BOM | `GET /boms` | `POST /boms` as planner | Each revision uses supported item conversions and whole base-unit requirements. |
| Production | `GET /work-orders` | Planner creates, reserves, releases, cancels, logs downtime and receives output (good units plus scrap with a reason). Warehouse issues material, optionally with an actual quantity per component. | A complete reservation is required before release and issue. Issuing less than reserved returns the difference to free stock and audits the variance. |
| Quality | `GET /batches`, `/batches/{id}/trace` | Quality records inspections, hold and release | New output begins on hold. The latest recorded decision must pass to release. |
| Dispatch | `GET /batches`, `/batches/{id}/trace` | `POST /batches/{id}/dispatch` as warehouse | Released output only. The shipment and stock movement commit together. |

Quantities for purchase, receipt, inventory and output are whole units in the item's base unit. Purchase prices are paise per base unit. A BOM component may use an explicit conversion, for example 1.25 kg becomes 1,250 g. For a new receipt body, get the order and line IDs from `GET /purchase-orders` and a matching bin from `GET /catalog`. For a batch trace, the response includes consumed reservations and lot→receipt→purchase references, process inspection records, and shipment details.

## Planning and analytics

`POST /planning` takes `bomId`, `warehouseId`, `units`, `availableMinutes` and `needByDay` (0 to 30) and returns per-material gross, shortage, reorder point, days of cover, the day dated receipts cover the requirement, and a suggested order with its order-by day and how many days late it is. It also returns the forecast (moving average, trend, backtest error) and capacity utilization. `GET /analytics` takes optional `from` and `to` timestamps and returns the five metrics, downtime by reason, scrap, and `scope.truncated`.

## Supplier webhook

`POST /webhooks/supplier` with headers `X-Supplier-Id`, `X-Supplier-Timestamp` (Unix seconds, within five minutes) and `X-Supplier-Signature`, the lower-case hex HMAC-SHA256 of `<timestamp>.<raw body>` using the supplier's secret. The JSON body is `{ "id": "<uuid>", "supplierId": "<same supplier>", "leadDays": 0-365 }`. A replay of the same event returns `{ "duplicate": true }`.

## Errors

Every error is `{ "error": { "code", "message", "requestId" } }` (validation adds `details`). Provider failures use `INTEGRATION_TIMEOUT` (504), `INTEGRATION_UNAVAILABLE` (502), `INTEGRATION_RATE_LIMITED` (503), `INTEGRATION_REJECTED` and `INTEGRATION_BAD_RESPONSE` (502), `INTEGRATION_NOT_FOUND` (404); the calculation services report `UPSTREAM_UNAVAILABLE` (503) and `SERVICE_ERROR` (502).

## Contract

Response bodies are typed in `api/contracts.ts`. The same schemas generate `openapi.json` and are checked against live responses by `test/workflow.test.ts` and for completeness by `test/unit/contracts.test.ts`. Regenerate the files with `npx tsx scripts/make-contracts.ts`.

## Run the collection

Seed the local database and run `node scripts/postman.mjs`. The runner reads DEMO_PASSWORD from the local environment, stores access tokens in memory for the run, and generates mutation keys. The collection is safe to repeat in the synthetic project. It rotates the NORTHSTAR webhook key, creates additional orders, issues material with actual quantities, logs downtime, consumes a small amount of stock, and dispatches two demonstration units each run.
