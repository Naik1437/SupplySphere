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

Prisma handles typed queries, transactions, and migration deployment. Parameterized SQL handles row locking and reconciliation. Reserve all candidate lots by stable lot ID, then write the movement and reservation inside the same transaction. Shortage rolls back every write for that order. A balance constraint and guarded movement update enforce `onHand >= reserved >= 0`. Release and cancellation deal with one order at a time. Material issue, output receipt, inspection, and dispatch each have state guards. Cancellation returns all unconsumed reservations.

Client UUIDs apply per actor across all state mutations. The same key and canonical input return the stored result. A changed route, resource or body returns a conflict. PostgreSQL serializes duplicate keys via its unique index. The ledger denies UPDATE, DELETE and TRUNCATE. Outbox acknowledgments are internal event processing records. The worker does not purchase shipments or transmit business data.

Inventory uses whole item base units, such as grams or pieces. BOM conversions use fixed decimal factors and reject fractional base units. Purchase line costs are integer paise per base unit. BOM revisions are immutable and pinned to work orders. Intermediate goods and multi-level BOMs are outside the current model. Warehouse stock is shared within the warehouse, while orders, BOMs and batches are department scoped. Approvals are capped by the finance account's paise limit.

## Calculations

For 8 units requiring 3 bearings each, 10 available, 4 incoming, five lead days, average demand 3 per day and safety stock 2, MRP returns gross 24, shortage 10 and reorder point 17. A 20-minute cycle and 120 minutes of capacity report 40 minutes short. Demand history 10, 20, 30, 40 forecasts 30 units using the last three periods. Incoming stock contributes to planning only. Reservations require material physically available.

Supplier rates use quantity-weighted on-time and accepted receipts. Receipt quantities 6 on-time and accepted, 4 late and rejected produce 60% for both metrics. Inventory uses age in days and sums item base-unit quantities. Production yield for 8 produced from 10 planned is 80%. Fulfillment measures dispatched production orders divided by total active or completed orders. Downtime sums recorded minutes. Empty denominators display a dash. The executive dataset is limited to the latest 10,000 scoped records per metric.
