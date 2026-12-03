# SupplySphere architecture and data ownership

The gateway routes one origin to Next.js and Express. Express owns authentication and all business records in PostgreSQL. The two FastAPI services calculate from scoped request data and hold no database credentials. Redis contains delivery state for BullMQ. PostgreSQL keeps the outbox and audit history, so business writes commit with their events. The worker records one processing audit per event.

```mermaid
flowchart LR
  User[Business user] --> Gateway[Caddy]
  Gateway --> Web[Next.js App Router]
  Gateway --> Api[Express REST API]
  Api --> DB[(PostgreSQL)]
  Api --> Plan[Planning FastAPI]
  Api --> Analytics[Analytics FastAPI]
  DB --> Worker[BullMQ worker and outbox publisher]
  Worker <--> Redis[(Redis)]
  Worker --> DB
  Api --> Mock[Protected supplier mock endpoint]
  Api --> EasyPost[EasyPost test tracker lookup]
```

```mermaid
erDiagram
  PLANT ||--o{ WAREHOUSE : owns
  PLANT ||--o{ DEPARTMENT : owns
  PLANT ||--o{ SUPPLIER : scopes
  WAREHOUSE ||--o{ BIN : contains
  BIN ||--o{ LOT : stores
  ITEM ||--o{ UNIT_CONVERSION : supports
  ITEM ||--o{ LOT : identifies
  LOT ||--o{ LEDGER : tracks
  SUPPLIER ||--o{ PURCHASE_ORDER : fulfills
  PURCHASE_ORDER ||--|{ PURCHASE_LINE : contains
  PURCHASE_LINE ||--o{ RECEIPT : receives
  RECEIPT ||--o| LOT : supplies
  ITEM ||--o{ BOM_VERSION : manufactured_by
  BOM_VERSION ||--|{ BOM_LINE : specifies
  BOM_VERSION ||--o{ WORK_ORDER : pins
  WORK_ORDER ||--o{ RESERVATION : assigns
  LOT ||--o{ RESERVATION : supplies
  WORK_ORDER ||--o{ DOWNTIME : records
  WORK_ORDER ||--o| BATCH : produces
  BATCH ||--o| LOT : stores
  BATCH ||--o{ INSPECTION : evaluates
  BATCH ||--o| SHIPMENT : dispatches
```

```mermaid
sequenceDiagram
  participant Browser
  participant API as Express
  participant PG as PostgreSQL
  participant FastAPI
  Browser->>API: Scoped purchase, receipt or work action + idempotency key
  API->>PG: Validate resources, lock rows, write state + movements + event
  PG-->>API: Commit or roll back as a unit
  API-->>Browser: Response / request ID
  Browser->>API: MRP or executive report
  API->>PG: Load scoped snapshot
  API->>FastAPI: Authenticated bounded calculation
  FastAPI-->>API: Metrics and assumptions
  API-->>Browser: Render live results
```

## Consistency

Prisma handles typed queries, transactions, and migration deployment. Parameterized SQL handles row locking and reconciliation. Reserve all candidate lots by stable lot ID, then write the movement and reservation inside the same transaction. Shortage rolls back every write for that order. A balance constraint and guarded movement update enforce `onHand >= reserved >= 0`. Release and cancellation deal with one order at a time. Material issue, output receipt, inspection, and dispatch each have state guards. Cancellation returns all unconsumed reservations. The pure rules (unit conversion, lot allocation, issue splitting, work-order transitions) live in `api/rules.ts` and are unit tested without a database.

PostgreSQL posts each ledger insert to its lot balance in the same transaction. New lots start at zero and the runtime role cannot edit balance columns directly. The stock-posting migration checks existing balances against ledger totals. The runtime login has explicit table and column grants. Demo seeding and test fixtures use the schema owner only in their local or CI contexts. Material issue accepts an optional actual quantity per component. The reserved quantity is consumed up to that amount and the remainder is returned to free stock by a separate `UNRESERVE` movement. The reservation keeps what was reserved and what was consumed, and the audit entry records the variance. Output receipt records scrap with a mandatory reason; good output plus scrap cannot exceed the plan, and good output must be supported by the issued quantity for every BOM component. Scrap records attempted, non-saleable units without asserting that a full BOM was consumed for each scrapped unit. Output, quality release, and dispatch require matching issue postings and accepted inbound receipts, including for upgraded batches. A zero issue returns available stock and leaves the order eligible for cancellation. Reservation and issue write in set-based operations using a consistent lot lock order.

Client UUIDs apply per actor across all state mutations. The same key and canonical input return the stored result. A changed route, resource or body returns a conflict. PostgreSQL serializes duplicate keys via its unique index. History is append-only in the database: triggers reject UPDATE, DELETE and TRUNCATE on the ledger, the audit log, inspections and downtime, and an idempotency record can be completed once and never changed or deleted. Outbox acknowledgments are internal event processing records. The worker does not purchase shipments or transmit business data.

Inventory uses whole item base units, such as grams or pieces. BOM conversions use fixed decimal factors and reject fractional base units. Purchase line costs are integer paise per base unit. BOM revisions are immutable and pinned to work orders. Intermediate goods and multi-level BOMs are outside the current model. Warehouse stock is shared within the warehouse, while orders, BOMs and batches are department scoped. Approvals are capped by the finance account's paise limit.

## Security controls

- **Sign-in.** Failed attempts are counted per source address (30 per 15 minutes), per account from one address (5) and per account overall (20). A locked sign-in answers 429 with `Retry-After`, even for the correct password; a success clears the account counters. The source address is the forwarded client address because Express trusts exactly the gateway hop (`TRUST_PROXY_HOPS`), so one attacker cannot lock everyone out behind the proxy.
- **Rate limits.** 1,200 requests per minute per address and 240 business mutations per minute per signed-in user. Counters live in Redis so every API replica shares them; if Redis fails they degrade to memory and log it.
- **Sessions.** Ten-minute access tokens, rotating refresh cookies, replay of a spent refresh token revokes the whole family, logout revokes it.
- **Supplier webhooks.** Each supplier has its own signing secret derived from the platform secret and a key version (`POST /suppliers/:id/webhook-key/rotate` bumps it and shows the new secret once). The request names the supplier, carries a timestamp within five minutes and an HMAC over the exact raw body. An unknown supplier and a bad signature are indistinguishable. Event IDs are unique per supplier, a body for another supplier is refused, and every applied event is audited.
- **Provider calls.** Bounded timeouts, an overall deadline, retries only for transient failures of idempotent or pure requests, classified errors (timeout 504, rate limit and outage 503/502, provider rejection 502, not found 404) that never echo URLs, headers or bodies, and a schema check on every provider answer.
- **Transport and containers.** A strict Content-Security-Policy and security headers on the web tier, nosniff and no-store on the API, Swagger on its own narrow policy and switchable off in production, containers that are read-only with all capabilities dropped and run as non-root, and a lean API image without the test toolchain.

## Calculations

For 8 units requiring 3 bearings each, 10 available, 4 incoming, five lead days, average demand 3 per day and safety stock 2, MRP returns gross 24, shortage 10 and reorder point 17. Suggested order quantity restores safety stock too (12) and must be placed one lead time before the need-by day; the planner sees how many days late it already is. Dated receipts give the day the requirement is first covered. A 20-minute cycle and 120 minutes of capacity report 40 minutes short, 133% utilization and a ceiling of 6 units. Demand history 10, 20, 30, 40 forecasts 30 units using the last three periods, with a least-squares trend (50) and an in-sample backtest error. Need-by shortages count stock and only inbound due by that day. The planner also receives horizon shortage and a coverage date. Receipts arriving later prompt an expediting warning. Express groups inbound by UTC day. Without an open PO, the longest active lead time in the plant applies, with seven days as the fallback if there are no active suppliers. Reservations require material physically available.

Supplier rates use quantity-weighted on-time and accepted receipts, plus average delay in days. Receipt quantities 6 on-time and accepted, 4 late and rejected produce 60% for both metrics. Inventory aging uses ledger entries at or before the reporting cutoff and groups balances by base unit. Production yield for 8 produced from 10 planned is 80%, with scrapped units reported separately. The dispatch metric measures dispatched production orders divided by active or completed production orders in the selected creation-date cohort. Shipments after the cutoff do not count, and a cancellation after the cutoff leaves the historical cohort intact. A migrated cancellation with no dated audit evidence is excluded because its historical cutover is unknown. Downtime uses event times, including events on work orders outside the creation cohort or later canceled. Undated legacy minutes appear only in all-time totals. Empty denominators display a dash. Every report takes an optional from/to window; each metric is limited to the newest 10,000 scoped records and the response says when that limit truncated it.

## Performance evidence

List endpoints sort newest first. [`evidence/query-plans.txt`](../evidence/query-plans.txt) shows their plans on a throwaway copy loaded with 20,000 orders, receipts and lots and 40,000 ledger rows; [`evidence/query-plans-before-list-indexes.txt`](../evidence/query-plans-before-list-indexes.txt) shows the same queries without the three list-order indexes added in migration `202612030006`. Inventory 7.3 ms to 0.19 ms, ledger 24.7 ms to 0.81 ms, receipts 12.2 ms to 0.14 ms, as the planner stops after one page instead of sorting every row in scope. `test/hardening.test.ts` shows there is no N+1: each list endpoint issues at most 12 statements for a page of 100 rows, within three of what a one-row page needs, and fewer than half as many statements as rows when a page has 20 or more. Full reconciliation scans every lot in scope (63 ms at 20,000 lots), which is expected for an audit and is bounded to 100 results.
