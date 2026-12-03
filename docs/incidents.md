# Incident drills and recovery

Use synthetic data in the SupplySphere Compose project. The database/API drills are in `test/incidents.test.ts`. The stopped-worker drill is in `ops/queue-drill.ps1`. Record actual command output under `evidence/`.

| Incident | Detect and diagnose | Contain and recover | Verify |
|---|---|---|---|
| Stock mismatch | Run reconciliation and compare lot count to signed movements. The controlled fixture increments balance only. | Revert the injected change on the test lot. In operations, stop issue on the affected lot and reconcile against an independent physical count and the immutable movements before posting an audited adjustment. | Difference disappears and ledger history is intact. |
| Failed work order | Reserve request returns a shortage and a request ID. Inspect reservations and status. | Keep the order in draft. Receive replenishment and reserve again. | No partial reservation before replenishment. Correct reservation after replenishment. |
| Incorrect BOM | Validation rejects a unit with no conversion. | Create a corrected revision. Leave previously assigned work orders tied to their prior revision. | Invalid version is absent and the prior work order still references its original revision. |
| Supplier delay | A promised date becomes overdue. The planning calculation excludes it from imminent incoming stock. | Confirm a revised delivery date in the synthetic fixture. | Shortage rises while overdue and goes back down after the date correction. |
| Duplicate receipt | Replay a receipt with the same key, then change the body with the original key. | Return the original result for a matching request. Reject the changed payload and investigate using the request ID. | One receipt and one lot persisted. |
| Queue backlog | Stop the worker and insert a controlled event into the durable outbox. Inspect pending state. | Start the worker. | Event reaches DONE with one processing audit. |

During a review, open the procurement dashboard, approve as finance, acknowledge as the owning supplier and receive as the warehouse operator. Calculate material requirements, reserve and release with the planner, issue materials as warehouse, and receive finished output as the planner. Show the held batch to dispatch, record an inspection and release as quality, then dispatch as warehouse. Open batch trace and read the linked input lots and receipt references. A suitable live change is adding a new BOM unit conversion and updating its numeric regression test.
