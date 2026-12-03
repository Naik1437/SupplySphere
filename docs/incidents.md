# Incident drills, root-cause analysis and recovery

Every incident below is a controlled drill on synthetic data. Request IDs, log lines and results come from the actual runs in
[`evidence/incident-rca-run.txt`](../evidence/incident-rca-run.txt) (`test/incidents.test.ts`),
[`evidence/worker-incident-log.txt`](../evidence/worker-incident-log.txt) and [`evidence/queue-incident.txt`](../evidence/queue-incident.txt).
The "root cause" of a drill is the failure class the injected fault represents; the evidence shows the platform detecting it, containing it and recovering.
Where a control is missing, it is listed under limitations rather than implied.

## 1. Stock mismatch

| | |
|---|---|
| Symptom | A lot's balance shows 21 while its movements add up to 20. |
| Detection | `GET /api/v1/inventory/reconciliation` (request `1b8ac21b-c00c-4a83-828a-f99d71e6d209`) returned `{onHand: 21, ledgerQuantity: 20}`; the test logged `Stock mismatch found through reconciliation: stored 21, ledger 20`. |
| Diagnosis | Compare `Lot.onHand/reserved` with the signed sums of `Ledger.quantityDelta/reservedDelta`. The drill injects a balance-only update, the class of fault where a balance changes without a movement (a manual SQL edit or a code path that skips `movement()`). |
| Root cause | Balance and ledger are separate rows. Only application code (`movement()` and `adjust()` in `api/production.ts` and `api/procurement.ts`) keeps them together, so a path that updates one without the other creates a gap. |
| Containment | Stop issue and adjustment on the affected lot. Do not edit the ledger: the database refuses it. |
| Recovery | Revert the injected change (request `82e431db-e39d-4b04-bc4d-f6affabc2a0e` shows an empty reconciliation). In operations, reconcile against a physical count and post an audited `POST /inventory/adjustments` with a reason. |
| Regression test | `test/incidents.test.ts` "stock mismatch"; `test/workflow.test.ts` asserts reconciliation is empty after partial issue, zero issue and cancel. |
| Prevention | Every stock write goes through one guarded update that also appends the ledger row in the same transaction. The ledger is append-only by trigger. `lot_balance_valid` enforces `onHand >= reserved >= 0`. Reconciliation is exposed to warehouse and finance. |
| Limitation | PostgreSQL does not itself force a balance edit to come with a ledger row (the application role may update `Lot`). A deferred constraint trigger would close that. |

## 2. Failed work order (material shortage)

| | |
|---|---|
| Symptom | Reserving a 15-unit order fails. |
| Detection | `POST /api/v1/work-orders/:id/reserve` returned 409 `MATERIAL_SHORTAGE` (request `ff29611c-b081-4180-b0cd-405734c50296`). |
| Diagnosis | The error names the short component. The order stays `DRAFT` and `Reservation` has no rows for it, which the test asserts. |
| Root cause | Requirement (30 units) exceeded available stock (20). Reservation allocates lots in stable id order inside one transaction, so a shortage on any component rolls back every earlier component. |
| Recovery | Receive replenishment, then reserve again (request `fbc251e0-684a-4c49-8abc-c9d90b0cbb30` returned 200 with 30 reserved). Cancelling afterwards returns the reservation (`reserved` back to 0). |
| Regression test | `test/incidents.test.ts` "failed work order"; `test/operations.test.ts` "reserves all-or-none under simultaneous competing orders"; `test/unit/rules.test.ts` for the allocation rule. |
| Prevention | All-or-none reservation, row locks ordered by lot id, and `STOCK_CONFLICT` when stock changed concurrently. |

## 3. Incorrect BOM

| | |
|---|---|
| Symptom | A new revision lists kilograms for a material that is only defined in pieces. |
| Detection | `POST /api/v1/boms` returned 422 `INVALID_UNIT` (request `2143f5ea-5598-4f2c-b3e0-e5debc961937`). |
| Root cause | The unit has no conversion for that item. Separately, a quantity that converts to a fractional base unit is rejected (`INVALID_QUANTITY`, `test/unit/rules.test.ts`). |
| Recovery | Create a corrected revision (request `76cea000-d8e5-47f7-b9c4-7e0b129a91cc`). The earlier work order still points at its original revision. |
| Prevention | Revisions are immutable and pinned to work orders; there is no edit endpoint. Conversions use decimal arithmetic. |

## 4. Supplier delay

| | |
|---|---|
| Symptom | Planning shows no shortage while a promised delivery is already overdue. |
| Detection | The purchase order list marks the order overdue; planning excludes inbound quantity whose due date has passed. |
| Diagnosis | With the delivery overdue, incoming drops from 40 to 0 and the shortage rises from 0 to 18 (asserted in the test). |
| Root cause | A supplier promise was counted as stock although its date had passed. |
| Recovery | Confirm a revised delivery date: incoming returns to 40 and shortage to 0. A supplier webhook (`POST /api/v1/webhooks/supplier`, per-supplier signed) can update lead time. |
| Prevention | Planning only counts inbound lines due within the next 30 days, each on its due day; analytics report on-time percentage and average delay per supplier. |

## 5. Duplicate receipt

| | |
|---|---|
| Symptom | The warehouse client retries a receipt after a timeout. |
| Detection | The replay with the same `Idempotency-Key` and body returned the original result with no new rows. Changing the quantity under that key returned 409 `IDEMPOTENCY_MISMATCH` (request `14aeb65e-580d-453c-b4b3-c37bd029670a`). |
| Root cause | A retried non-idempotent write. |
| Recovery | None needed: one receipt and one lot exist (asserted). |
| Prevention | Per-user idempotency keys with a canonical fingerprint, a unique key row, over-receipt guard, and database triggers that make the stored result write-once. |

## 6. Production queue backlog

| | |
|---|---|
| Symptom | Work-release events pile up and never complete. |
| Detection (drill) | `ops/queue-drill.ps1` stops the worker and inserts an event: the database outbox shows `PENDING` ([queue-incident.txt](../evidence/queue-incident.txt)). The finance dashboard and `GET /api/v1/jobs?status=PENDING` show it. |
| Detection (failure) | An event for a still-draft order is retried three times and logged as `job_failed` attempts 1, 2 and 3 ([worker-incident-log.txt](../evidence/worker-incident-log.txt)), then shows as `FAILED`. |
| Root cause | (a) the publisher was stopped; (b) the event referred to an order that was not released yet. |
| Recovery | Start the worker: the event reaches `DONE` with exactly one `JOB_PROCESSED` audit. For the failed event, fix the cause (reserve and release the order), then `POST /api/v1/jobs/:id/retry` as finance (a warehouse user is refused with 403, request `0be5c697-b9bf-4eb2-90e2-ff0ebac8c99b`). |
| Prevention | Events are written in the same transaction as the business change (outbox), jobs use the event id as the queue job id, a claim step makes processing exactly-once, and the worker drains running jobs on SIGTERM ([shutdown-drill.txt](../evidence/shutdown-drill.txt)). |

## Reviewer walk-through

Approve as finance, acknowledge as the owning supplier and receive as the warehouse operator. Plan with a need-by day, reserve and release with the planner, issue materials as warehouse with an actual quantity below the reservation, receive output with scrap, record an inspection and release as quality, then dispatch as warehouse. Open the batch trace to show consumed quantity, scrap, inspection history and the receipt-to-supplier lineage. The evaluator edge case is run the same way as the drills above: reproduce with the request ID, inspect `Audit`, `Ledger` and the container logs, fix, add a regression test, and state the prevention.
