# API contracts

Use the local gateway at http://127.0.0.1:8115/api/v1. [Swagger UI](http://127.0.0.1:8115/api/v1/docs/) exposes the running routes, request schemas, auth and error structure. The [OpenAPI file](openapi.json) matches the same route definitions. The [Postman collection](SupplySphere.postman_collection.json) advances a synthetic purchase and batch through the scoped roles.

## Shared behavior

Sign in at `POST /auth/login` with email and password. Use the returned access token in the Authorization bearer header. `POST /auth/refresh` uses the HttpOnly cookie and rotates within the session family. Reusing a spent refresh token revokes the family. `POST /auth/logout` revokes the family and clears the cookie.

A successful reply includes `data` and `meta.requestId`. Lists also return offset, limit and the number returned. Lists with a workflow status accept `status`, such as `/purchase-orders?limit=12&offset=0&status=APPROVED`. Expect a safe error object containing `code`, `message`, and `requestId`. Validation may include field details. A 404 can indicate a record outside your authorized scope. A 409 indicates a state or data conflict. A 422 indicates invalid input. A 503 can indicate a temporarily unavailable service.

Send a new UUID in `Idempotency-Key` with each business mutation. Retry the same operation with the exact same key and payload. Changing the resource or payload with that key produces a 409. A successful replay returns the original result and makes no additional database writes.

| Area | Read | Write and role | Key state rule |
|---|---|---|---|
| Suppliers | `GET /suppliers` | `POST /suppliers` as procurement | Scope by plant. Supplier users see only their supplier account. |
| Purchasing | `GET /purchase-orders` | Create as procurement, approve as finance, acknowledge as the owning supplier | Approval enforces the per-account amount limit. |
| Receiving | `GET /receipts` | `POST /receipts` as warehouse | Receive acknowledged or partial lines within outstanding quantity. Accepted receipts create one raw lot. |
| Inventory | `GET /inventory`, `/ledger`, `/inventory/reconciliation` | `POST /inventory/adjustments` as warehouse | Raw stock changes require a reason and preserve existing reservations. |
| BOM | `GET /boms` | `POST /boms` as planner | Each revision uses supported item conversions and whole base-unit requirements. |
| Production | `GET /work-orders` | Planner creates, reserves, releases, cancels and receives output. Warehouse issues material. | A complete reservation is required before release and issue. |
| Quality | `GET /batches`, `/batches/{id}/trace` | Quality records inspections, hold and release | New output begins on hold. The latest recorded decision must pass to release. |
| Dispatch | `GET /batches`, `/batches/{id}/trace` | `POST /batches/{id}/dispatch` as warehouse | Released output only. The shipment and stock movement commit together. |

Quantities for purchase, receipt, inventory and output are whole units in the item's base unit. Purchase prices are paise per base unit. A BOM component may use an explicit conversion, for example 1.25 kg becomes 1,250 g. For a new receipt body, get the order and line IDs from `GET /purchase-orders` and a matching bin from `GET /catalog`. For a batch trace, the response includes consumed reservations and lot→receipt→purchase references, process inspection records, and shipment details.

## Run the collection

Seed the local database and run `node scripts/postman.mjs`. The runner reads DEMO_PASSWORD from the local environment, stores access tokens in memory for the run, and generates mutation keys. The collection is safe to repeat in the synthetic project. It creates additional orders, consumes a small amount of stock, and dispatches two demonstration units each run.
