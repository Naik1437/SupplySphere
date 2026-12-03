# SupplySphere assessment matrix

Source: Project 15 v1.0. The complete 12-page text under the private reference directory was read in original page order. The independent atomic tracking total remains 477. Scores use the official 30/25/15/15/15 rubric, and only the evaluator can award marks.

Verified implementation source: `737e4f8f6201ddc19f467337fe28be788ae32443`. Local results: 355/477 atomic rows verified. 59 partial, 4 implemented, 42 blocked and 17 pending. No assessment is fully verified across all required environments.

| ID | Assessment | Pages | Verified locally | Other rows | GitHub CI | Hosted/provider | Local evidence and gap |
|---|---|---|---:|---:|---|---|---|
| A01 | Manufacturing frontend | 3–4 | 29 | 4 | Unverified | — | Role dashboards and desktop/mobile browser evidence. [browser-ui-regression.txt](evidence/browser-ui-regression.txt), [static-checks.txt](evidence/static-checks.txt), [compose-final-start.txt](evidence/compose-final-start.txt) |
| A02 | Manufacturing backend APIs | 4 | 32 | 3 | Unverified | — | REST workflow, pagination and errors. [postgres-final.txt](evidence/postgres-final.txt), [postman.txt](evidence/postman.txt) |
| A03 | Supply chain database | 4–5 | 33 | 5 | Unverified | — | PostgreSQL constraints, locking and reconciliation. [postgres-final.txt](evidence/postgres-final.txt), [runtime-monitoring.txt](evidence/runtime-monitoring.txt) |
| A04 | Industrial authorization | 5 | 29 | 2 | Unverified | — | Role, plant, warehouse, department and supplier tests. [postgres-final.txt](evidence/postgres-final.txt) |
| A05 | Python MRP and planning | 5–6 | 25 | 2 | Unverified | — | MRP, reorder, forecast, capacity, shortage and dependency recovery. [python-final.txt](evidence/python-final.txt), [postgres-final.txt](evidence/postgres-final.txt), [operational-probes.txt](evidence/operational-probes.txt) |
| A06 | FastAPI operations analytics | 6 | 24 | 2 | Unverified | — | Five metrics from live scoped data and numeric fixtures. [python-final.txt](evidence/python-final.txt), [postgres-final.txt](evidence/postgres-final.txt) |
| A07 | Production workflow engine | 6–7 | 28 | 3 | Unverified | — | Concurrent stock reservation, quality gates and lineage. [postgres-final.txt](evidence/postgres-final.txt), [browser-ui-regression.txt](evidence/browser-ui-regression.txt) |
| A08 | Supply chain integrations | 7 | 29 | 7 | Unverified | Blocked | Local mock, CSV/EDI and scanner checks. EasyPost sandbox blocked. [browser-ui-regression.txt](evidence/browser-ui-regression.txt), [postgres-final.txt](evidence/postgres-final.txt), [operational-probes.txt](evidence/operational-probes.txt) |
| A09 | Docker manufacturing stack | 7–8 | 31 | 8 | Unverified | — | All eight long running containers, retry and restart. [runtime-monitoring.txt](evidence/runtime-monitoring.txt), [queue-incident.txt](evidence/queue-incident.txt), [restore-and-restart.txt](evidence/restore-and-restart.txt) |
| A10 | Git domain governance | 8 | 2 | 22 | Unverified | — | Ownership file and local commits. Remote protections and review blocked. [runtime-monitoring.txt](evidence/runtime-monitoring.txt) |
| A11 | Manufacturing CI/CD | 8–9 | 5 | 22 | Unverified | Blocked | Workflow definitions and local checks. Hosted runs and approval blocked. [static-checks.txt](evidence/static-checks.txt), [compose-final-start.txt](evidence/compose-final-start.txt), [npm-audit-after.json](evidence/npm-audit-after.json) |
| A12 | Inventory and production testing | 9 | 31 | 2 | Unverified | — | PostgreSQL, Supertest, Playwright and calculation suites. [postgres-final.txt](evidence/postgres-final.txt), [python-final.txt](evidence/python-final.txt), [browser-ui-regression.txt](evidence/browser-ui-regression.txt), [static-checks.txt](evidence/static-checks.txt) |
| A13 | Manufacturing API documentation | 9 | 19 | 7 | Unverified | — | Swagger and executable Postman workflow. [postman.txt](evidence/postman.txt), [operational-probes.txt](evidence/operational-probes.txt) |
| A14 | Manufacturing deployment | 10 | 6 | 27 | Unverified | Blocked | Local private services, backup and restore. Hosted DNS/HTTPS and release blocked. [restore-and-restart.txt](evidence/restore-and-restart.txt), [runtime-monitoring.txt](evidence/runtime-monitoring.txt), [postgres-final.txt](evidence/postgres-final.txt) |
| A15 | Manufacturing incident simulation | 10–11 | 32 | 6 | Unverified | — | Six controlled synthetic incidents and fault recovery. [postgres-final.txt](evidence/postgres-final.txt), [queue-incident.txt](evidence/queue-incident.txt) |

## Atomic tracking

The CSV includes the same row statuses, expected verification method, evidence, and blockers. A checked item refers to the stated local criterion only.

### A01 · Manufacturing frontend

- [x] **A01.001** Procurement dashboard with supplier and PO creation/approval actions · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.002** Supplier dashboard with own orders and acknowledgment · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.003** Warehouse dashboard with receiving, bins, ledger and material issue · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A01.004** Production planning dashboard with MRP, reservations and capacity · p3–4 §6 01 objective · LOCAL · **PARTIAL**. MRP and reservation were verified in the planner's Planning and Work Orders views respectively.
- [x] **A01.005** Work order dashboard with release, consumption and output receipt · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.006** Quality inspection dashboard with batch disposition and hold/release · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.007** Dispatch dashboard with readiness and shipment action · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.008** Executive dashboard using actual operations metrics · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.009** Responsive React/Next.js App Router + TypeScript + Tailwind or MUI · p2 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.010** TanStack Query and/or Redux Toolkit with schema-based form validation · p2 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.011** Semantic controls · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.012** Keyboard navigation · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.013** Visible validation · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.014** Loading state · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.015** Empty state · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.016** Error state · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.017** Responsive layout · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.018** Use clear module boundaries and readable names · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A01.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A01.020** Automated main success-path test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.021** Automated invalid-input test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.022** Automated authorization or boundary test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.023** Automated failure-path test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.024** Document setup/configuration · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.025** Document design decisions and usage · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.026** Runnable demonstration from documented setup · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.028** Passing automated tests with captured results · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A01.029** Explain design, demonstrate and make a small requested change · p3–4 §6 01 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A01.030** Meaningful source commits in designated repository · p3–4 §6 01 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A01.031** Assessment-specific README/documentation · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.032** Automated test files and captured test run or CI result · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A02 · Manufacturing backend APIs

- [x] **A02.001** Supplier API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.002** Purchase order API with lines and approval flow · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.003** Goods receipt API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.004** Inventory API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.005** BOM API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.006** Work order API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.007** Material issue API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.008** Quality API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.009** Dispatch API · p4 §6 02 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.010** Node.js Express modular REST API · p2 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.011** Document service entity ownership and prevent duplication of authoritative data · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.012** Consistent API response envelope · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.013** Consistent error envelope · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.014** Pagination · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.015** Filtering · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.016** Request IDs and correlation · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.017** Versioned API · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.018** Server-side untrusted input validation · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A02.019** Least privilege and sensitive record log redaction · p11 §8 · LOCAL · **PARTIAL**. Scope denials and structured logs verified; expanded deployment privilege review remains.
- [x] **A02.020** Use clear module boundaries and readable names · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.021** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.022** Automated main success-path test · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.023** Automated invalid-input test · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.024** Automated authorization or boundary test · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.025** Automated failure-path test · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.026** Document setup/configuration · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.027** Document design decisions and usage · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.028** Runnable demonstration from documented setup · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.029** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.030** Passing automated tests with captured results · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A02.031** Explain design, demonstrate and make a small requested change · p4 §6 02 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A02.032** Meaningful source commits in designated repository · p4 §6 02 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A02.033** Assessment-specific README/documentation · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.034** Automated test files and captured test run or CI result · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A02.035** Assessment-appropriate screenshots, recording, collection, logs or live URL · p4 §6 02 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A03 · Supply chain database

- [x] **A03.001** Warehouse model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.002** Bin model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.003** Item model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.004** Unit model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.005** Supplier model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.006** Purchase line model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.007** Stock ledger model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.008** BOM version model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.009** Batch model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.010** Work order model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.011** Quality result model · p4–5 §6 03 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.012** Concurrency control where relevant · p4–5 §6 03 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.013** Duplicate requests/events where relevant · p4–5 §6 03 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.014** Transaction boundaries where relevant · p4–5 §6 03 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.015** Safe retry behavior where relevant · p4–5 §6 03 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.016** PostgreSQL and documented ORM/query-layer justification · p2 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.017** Foreign-key, unique and check constraints · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.018** Atomic transactions and documented concurrency control · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A03.019** Indexes based on query patterns · p11 §8 · LOCAL · **IMPLEMENTED**. Indexes and bounded relation queries exist. Query plans and query-count profiling remain.
- [ ] **A03.020** Avoid N+1 queries · p11 §8 · LOCAL · **IMPLEMENTED**. Indexes and bounded relation queries exist. Query plans and query-count profiling remain.
- [ ] **A03.021** Evidence for significant performance claims · p11 §8 · LOCAL · **PARTIAL**. Planning benchmark completed. No PostgreSQL optimization claims or DB-load evidence.
- [x] **A03.022** Explicit state transitions and important audit history · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.023** Use clear module boundaries and readable names · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.024** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.025** Automated main success-path test · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.026** Automated invalid-input test · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.027** Automated authorization or boundary test · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.028** Automated failure-path test · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.029** Document setup/configuration · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.030** Document design decisions and usage · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.031** Runnable demonstration from documented setup · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.032** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.033** Passing automated tests with captured results · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A03.034** Explain design, demonstrate and make a small requested change · p4–5 §6 03 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A03.035** Meaningful source commits in designated repository · p4–5 §6 03 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A03.036** Assessment-specific README/documentation · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.037** Automated test files and captured test run or CI result · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.038** Assessment-appropriate screenshots, recording, collection, logs or live URL · p4–5 §6 03 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A04 · Industrial authorization

- [x] **A04.001** Plant permissions · p5 §6 04 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.002** Warehouse permissions · p5 §6 04 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.003** Department permissions · p5 §6 04 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.004** Supplier portal access with resource ownership · p5 §6 04 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.005** Approval limits · p5 §6 04 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.006** Auditable stock adjustments · p5 §6 04 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.007** Concurrency control where relevant · p5 §6 04 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.008** Duplicate requests/events where relevant · p5 §6 04 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.009** Transaction boundaries where relevant · p5 §6 04 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.010** Safe retry behavior where relevant · p5 §6 04 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.011** JWT/session authentication · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.012** Refresh token rotation · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.013** Revocation · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.014** RBAC · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.015** Resource-level authorization · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.016** Use clear module boundaries and readable names · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.017** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.018** Automated main success-path test · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.019** Automated invalid-input test · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.020** Automated authorization or boundary test · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.021** Automated failure-path test · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.022** Document setup/configuration · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.023** Document design decisions and usage · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.024** Runnable demonstration from documented setup · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.025** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.026** Passing automated tests with captured results · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A04.027** Explain design, demonstrate and make a small requested change · p5 §6 04 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A04.028** Meaningful source commits in designated repository · p5 §6 04 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A04.029** Assessment-specific README/documentation · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.030** Automated test files and captured test run or CI result · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A04.031** Assessment-appropriate screenshots, recording, collection, logs or live URL · p5 §6 04 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A05 · Python MRP and planning

- [x] **A05.001** Material requirements planning · p5–6 §6 05 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.002** Reorder points · p5–6 §6 05 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.003** Demand forecast baseline · p5–6 §6 05 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.004** Production capacity · p5–6 §6 05 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.005** Shortage reporting · p5–6 §6 05 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.006** Explainable planning assumptions · p5–6 §6 05 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.007** Sample input and output · p5–6 §6 05 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.008** Data validation · p5–6 §6 05 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.009** Error handling · p5–6 §6 05 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.010** Small performance or correctness benchmark · p5–6 §6 05 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.011** Python 3 FastAPI Pydantic pytest · p2 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.012** Use clear module boundaries and readable names · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.013** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.014** Automated main success-path test · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.015** Automated invalid-input test · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.016** Automated authorization or boundary test · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.017** Automated failure-path test · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.018** Document setup/configuration · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.019** Document design decisions and usage · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.020** Runnable demonstration from documented setup · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.021** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.022** Passing automated tests with captured results · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A05.023** Explain design, demonstrate and make a small requested change · p5–6 §6 05 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A05.024** Meaningful source commits in designated repository · p5–6 §6 05 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A05.025** Assessment-specific README/documentation · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.026** Automated test files and captured test run or CI result · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A05.027** Assessment-appropriate screenshots, recording, collection, logs or live URL · p5–6 §6 05 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A06 · FastAPI operations analytics

- [x] **A06.001** Supplier performance reporting endpoint · p6 §6 06 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.002** Inventory aging reporting endpoint · p6 §6 06 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.003** Production yield reporting endpoint · p6 §6 06 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.004** Order fulfillment reporting endpoint · p6 §6 06 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.005** Downtime reporting endpoint · p6 §6 06 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.006** Sample input and output · p6 §6 06 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.007** Data validation · p6 §6 06 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.008** Error handling · p6 §6 06 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.009** Small performance or correctness benchmark · p6 §6 06 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.010** Python 3 FastAPI Pydantic HTTPX/pytest · p2–3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.011** Use clear module boundaries and readable names · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.012** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.013** Automated main success-path test · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.014** Automated invalid-input test · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.015** Automated authorization or boundary test · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.016** Automated failure-path test · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.017** Document setup/configuration · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.018** Document design decisions and usage · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.019** Runnable demonstration from documented setup · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.020** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.021** Passing automated tests with captured results · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A06.022** Explain design, demonstrate and make a small requested change · p6 §6 06 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A06.023** Meaningful source commits in designated repository · p6 §6 06 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A06.024** Assessment-specific README/documentation · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.025** Automated test files and captured test run or CI result · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A06.026** Assessment-appropriate screenshots, recording, collection, logs or live URL · p6 §6 06 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A07 · Production workflow engine

- [x] **A07.001** BOM validation · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.002** Material reservation · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.003** Work order release · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.004** Material consumption · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.005** Output receipt · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.006** Quality hold · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.007** Quality release · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.008** Dispatch readiness · p6–7 §6 07 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.009** Capstone: stock ledger accuracy · p6–7 §6 07 objective; p11 §7 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.010** Capstone: batch traceability · p6–7 §6 07 objective; p11 §7 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A07.011** Capstone: controlled evaluator edge case · p6–7 §6 07 objective; p11 §7 · LOCAL · **PARTIAL**. Controlled stock race and incident rehearsals passed. Evaluator-led challenge is still pending.
- [x] **A07.012** Concurrency control where relevant · p6–7 §6 07 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.013** Duplicate requests/events where relevant · p6–7 §6 07 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.014** Transaction boundaries where relevant · p6–7 §6 07 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.015** Safe retry behavior where relevant · p6–7 §6 07 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.016** Use clear module boundaries and readable names · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.017** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.018** Automated main success-path test · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.019** Automated invalid-input test · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.020** Automated authorization or boundary test · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.021** Automated failure-path test · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.022** Document setup/configuration · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.023** Document design decisions and usage · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.024** Runnable demonstration from documented setup · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.025** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.026** Passing automated tests with captured results · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A07.027** Explain design, demonstrate and make a small requested change · p6–7 §6 07 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A07.028** Meaningful source commits in designated repository · p6–7 §6 07 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A07.029** Assessment-specific README/documentation · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.030** Automated test files and captured test run or CI result · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A07.031** Assessment-appropriate screenshots, recording, collection, logs or live URL · p6–7 §6 07 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A08 · Supply chain integrations

- [x] **A08.001** Supplier API mock (mock explicitly required) · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A08.002** Real shipping provider sandbox · p7 §6 08 objective · PROVIDER · **BLOCKED**. No authorized EasyPost test key and tracker available in this environment. The service returned SANDBOX_NOT_CONFIGURED without contacting the provider.
- [x] **A08.003** Barcode scanning interface · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.004** QR scanning interface · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.005** CSV import · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.006** CSV export · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.007** EDI-like import · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.008** EDI-like export · p7 §6 08 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.009** Concurrency control where relevant · p7 §6 08 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.010** Duplicate requests/events where relevant · p7 §6 08 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.011** Transaction boundaries where relevant · p7 §6 08 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.012** Safe retry behavior where relevant · p7 §6 08 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A08.013** Integration timeouts · p2 §3; 11 §8 · LOCAL · **IMPLEMENTED**. Bounded provider adapter is implemented. A provider-side timeout and retry were not exercised.
- [ ] **A08.014** Integration retries · p2 §3; 11 §8 · LOCAL · **IMPLEMENTED**. Bounded provider adapter is implemented. A provider-side timeout and retry were not exercised.
- [x] **A08.015** Integration authentication · p2 §3 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.016** Webhook verification · p2 §3 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.017** Idempotency · p2 §3; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.018** Duplicate events · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A08.019** Dependency outage handling · p11 §8 · LOCAL · **PARTIAL**. A real internal planning outage was exercised. Provider outage test requires sandbox access.
- [x] **A08.020** Do not blindly retry non-idempotent calls · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.021** Use clear module boundaries and readable names · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.022** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.023** Automated main success-path test · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.024** Automated invalid-input test · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.025** Automated authorization or boundary test · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.026** Automated failure-path test · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.027** Document setup/configuration · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.028** Document design decisions and usage · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.029** Runnable demonstration from documented setup · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A08.030** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p7 §6 08 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A08.031** Passing automated tests with captured results · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A08.032** Explain design, demonstrate and make a small requested change · p7 §6 08 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A08.033** Meaningful source commits in designated repository · p7 §6 08 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A08.034** Assessment-specific README/documentation · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.035** Automated test files and captured test run or CI result · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.036** Assessment-appropriate screenshots, recording, collection, logs or live URL · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A09 · Docker manufacturing stack

- [x] **A09.001** Containerize Next.js UI · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.002** Containerize Express API · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.003** Containerize FastAPI planning service · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.004** Containerize FastAPI analytics service · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.005** Containerize PostgreSQL · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.006** Containerize Redis · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.007** Containerize worker processes · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.008** Container health checks · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.009** Persistent storage · p7–8 §6 09 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.010** Reproducible local configuration · p7–8 §6 09 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A09.011** Reproducible staging configuration · p7–8 §6 09 checklist · LOCAL · **PARTIAL**. Production overlay parsed locally. No hosted environment in scope has been exercised.
- [ ] **A09.012** Reproducible production-like configuration · p7–8 §6 09 checklist · LOCAL · **PARTIAL**. Production overlay parsed locally. No hosted environment in scope has been exercised.
- [x] **A09.013** No committed secrets · p7–8 §6 09 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.014** Redis and BullMQ or suitable Python job mechanism · p2–3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.015** Retry-safe idempotent background jobs · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.016** Failed job tracking and controlled recovery · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.017** Health/readiness endpoints · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.018** Structured logs · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.019** Basic actionable metrics and errors · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A09.020** Graceful shutdown · p3 §5 · LOCAL · **PARTIAL**. Worker stop/start was exercised. Graceful drain during active work needs dedicated measurement.
- [x] **A09.021** Process restart recovery · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.022** Safe .env.example only; no secrets committed · p3 §5; 12 §11–12 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.023** Typed contracts, lint/format and documented configuration · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.024** Use clear module boundaries and readable names · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A09.025** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A09.026** Automated main success-path test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A09.027** Automated invalid-input test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A09.028** Automated authorization or boundary test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A09.029** Automated failure-path test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.030** Document setup/configuration · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.031** Document design decisions and usage · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.032** Runnable demonstration from documented setup · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.033** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.034** Passing automated tests with captured results · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A09.035** Explain design, demonstrate and make a small requested change · p7–8 §6 09 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A09.036** Meaningful source commits in designated repository · p7–8 §6 09 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A09.037** Assessment-specific README/documentation · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.038** Automated test files and captured test run or CI result · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.039** Assessment-appropriate screenshots, recording, collection, logs or live URL · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A10 · Git domain governance

- [ ] **A10.001** Domain ownership · p8 §6 10 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.002** Protected branches · p8 §6 10 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.003** Reviewed inventory changes · p8 §6 10 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.004** Reviewed ledger changes · p8 §6 10 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A10.005** Migration sequencing · p8 §6 10 objective · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A10.006** Release tags · p8 §6 10 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.007** Git and GitHub source with meaningful history · p3 §4; 11 §9; 12 §12 · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.008** No secrets or original company confidential files on public repo · p12 §11–13; directive §5 · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.009** Use clear module boundaries and readable names · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.010** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.011** Automated main success-path test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.012** Automated invalid-input test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.013** Automated authorization or boundary test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.014** Automated failure-path test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A10.015** Document setup/configuration · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A10.016** Document design decisions and usage · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.017** Runnable demonstration from documented setup · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.018** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.019** Passing automated tests with captured results · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.020** Explain design, demonstrate and make a small requested change · p8 §6 10 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A10.021** Meaningful source commits in designated repository · p8 §6 10 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A10.022** Assessment-specific README/documentation · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.023** Automated test files and captured test run or CI result · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A10.024** Assessment-appropriate screenshots, recording, collection, logs or live URL · p8 §6 10 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.

### A11 · Manufacturing CI/CD

- [ ] **A11.001** Automated tests in GitHub Actions · p8–9 §6 11 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A11.002** Schema checks · p8–9 §6 11 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A11.003** Security scans · p8–9 §6 11 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A11.004** Docker builds · p8–9 §6 11 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A11.005** Staging deployment · p8–9 §6 11 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A11.006** Approval-based releases · p8–9 §6 11 objective · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A11.007** Reproducible local configuration · p8–9 §6 11 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.008** Reproducible staging configuration · p8–9 §6 11 checklist · LOCAL · **PARTIAL**. Overlay parsed locally. Staging/production runs remain blocked.
- [ ] **A11.009** Reproducible production-like configuration · p8–9 §6 11 checklist · LOCAL · **PARTIAL**. Overlay parsed locally. Staging/production runs remain blocked.
- [x] **A11.010** No committed secrets · p8–9 §6 11 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.011** GitHub Actions workflow files and CI/CD run evidence · p11 §9 · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [ ] **A11.012** Use clear module boundaries and readable names · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.013** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.014** Automated main success-path test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.015** Automated invalid-input test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.016** Automated authorization or boundary test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.017** Automated failure-path test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A11.018** Document setup/configuration · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.019** Document design decisions and usage · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.020** Runnable demonstration from documented setup · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.021** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.022** Passing automated tests with captured results · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.023** Explain design, demonstrate and make a small requested change · p8–9 §6 11 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A11.024** Meaningful source commits in designated repository · p8–9 §6 11 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A11.025** Assessment-specific README/documentation · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.026** Automated test files and captured test run or CI result · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A11.027** Assessment-appropriate screenshots, recording, collection, logs or live URL · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.

### A12 · Inventory and production testing

- [x] **A12.001** Concurrent stock reservations · p9 §6 12 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.002** BOM quantity calculations · p9 §6 12 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.003** Unit conversions · p9 §6 12 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.004** Duplicate goods receipts · p9 §6 12 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.005** Batch traceability · p9 §6 12 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.006** Quality holds · p9 §6 12 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.007** Concurrency control where relevant · p9 §6 12 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.008** Duplicate requests/events where relevant · p9 §6 12 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.009** Transaction boundaries where relevant · p9 §6 12 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.010** Safe retry behavior where relevant · p9 §6 12 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.011** Jest or Vitest · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.012** React Testing Library · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.013** Supertest · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.014** pytest · p2–3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.015** HTTPX · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.016** Playwright · p3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.017** Unit/API/integration/end-to-end/security/failure-path coverage · p2 §3 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.018** Use clear module boundaries and readable names · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.020** Automated main success-path test · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.021** Automated invalid-input test · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.022** Automated authorization or boundary test · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.023** Automated failure-path test · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.024** Document setup/configuration · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.025** Document design decisions and usage · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.026** Runnable demonstration from documented setup · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.028** Passing automated tests with captured results · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A12.029** Explain design, demonstrate and make a small requested change · p9 §6 12 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A12.030** Meaningful source commits in designated repository · p9 §6 12 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A12.031** Assessment-specific README/documentation · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.032** Automated test files and captured test run or CI result · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A12.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p9 §6 12 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A13 · Manufacturing API documentation

- [x] **A13.001** Supplier contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.002** Purchasing contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.003** Receipt contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.004** Inventory contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.005** BOM contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.006** Production contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.007** Quality contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.008** Dispatch contracts · p9 §6 13 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.009** OpenAPI/Swagger · p3 §4; 11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.010** Postman collection · p3 §4; 11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.011** Use clear module boundaries and readable names · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A13.012** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p9 §6 13 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A13.013** Automated main success-path test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A13.014** Automated invalid-input test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A13.015** Automated authorization or boundary test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A13.016** Automated failure-path test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A13.017** Document setup/configuration · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.018** Document design decisions and usage · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.019** Runnable demonstration from documented setup · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A13.020** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p9 §6 13 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A13.021** Passing automated tests with captured results · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A13.022** Explain design, demonstrate and make a small requested change · p9 §6 13 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A13.023** Meaningful source commits in designated repository · p9 §6 13 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A13.024** Assessment-specific README/documentation · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.025** Automated test files and captured test run or CI result · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.026** Assessment-appropriate screenshots, recording, collection, logs or live URL · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A14 · Manufacturing deployment

- [ ] **A14.001** Deploy to cloud VM or managed hosting · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.002** Private database access · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.003** Backup · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.004** Restore · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.005** Monitoring · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.006** Secure supplier integrations · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.007** Controlled migrations · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.008** DNS · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.009** HTTPS · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.010** Reverse proxy · p10 §6 14 objective · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [x] **A14.011** Reproducible local configuration · p10 §6 14 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.012** Reproducible staging configuration · p10 §6 14 checklist · LOCAL · **PARTIAL**. Local overlay validation and restore completed. Hosted reproducibility has not been observed.
- [ ] **A14.013** Reproducible production-like configuration · p10 §6 14 checklist · LOCAL · **PARTIAL**. Local overlay validation and restore completed. Hosted reproducibility has not been observed.
- [x] **A14.014** No committed secrets · p10 §6 14 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.015** Live application URL and API base URL · p11 §9 · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [ ] **A14.016** Deployment notes and DNS/HTTPS evidence · p11 §9 · HOSTED · **BLOCKED**. No authorized, eligible full-stack ₹0 host with DNS/HTTPS and release approval was established. Evidence listed is local.
- [x] **A14.017** Backup/restore evidence · p11 §9; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.018** Use clear module boundaries and readable names · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.020** Automated main success-path test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.021** Automated invalid-input test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.022** Automated authorization or boundary test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.023** Automated failure-path test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [x] **A14.024** Document setup/configuration · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.025** Document design decisions and usage · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.026** Runnable demonstration from documented setup · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.028** Passing automated tests with captured results · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.029** Explain design, demonstrate and make a small requested change · p10 §6 14 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A14.030** Meaningful source commits in designated repository · p10 §6 14 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A14.031** Assessment-specific README/documentation · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.032** Automated test files and captured test run or CI result · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.
- [ ] **A14.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Relevant local code or category evidence exists. This exact acceptance step has not been verified.

### A15 · Manufacturing incident simulation

- [x] **A15.001** Stock mismatch · p10–11 §6 15 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.002** Failed work order · p10–11 §6 15 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.003** Incorrect BOM · p10–11 §6 15 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.004** Supplier delay · p10–11 §6 15 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.005** Duplicate receipt · p10–11 §6 15 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.006** Production queue backlog · p10–11 §6 15 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.007** Concurrency control where relevant · p10–11 §6 15 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.008** Duplicate requests/events where relevant · p10–11 §6 15 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.009** Transaction boundaries where relevant · p10–11 §6 15 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.010** Safe retry behavior where relevant · p10–11 §6 15 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.011** README prerequisites/environment/migrations/seed/local run/test/deploy commands · p11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.012** Architecture diagram · p11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.013** Database ER diagram · p11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.014** Service/data-flow diagram · p11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.015** Automated test coverage or execution report · p11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.016** Dockerfiles and Compose included · p11 §9 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A15.017** Short demo recording or scheduled live demonstration · p11 §9 · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [x] **A15.018** Known limitations, assumptions, mock disclosure · p11 §9; 12 §11–12 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A15.019** Explain architecture and browser-to-database journey; demonstrate and modify · p12 §11 · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [x] **A15.020** Use synthetic data and sandbox services only · p12 §11; §13 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A15.021** Alternative stack/hosting requires evaluator approval and written explanation · p12 §13 · LOCAL · **PARTIAL**. Mandated technology used. Evaluator approval and cohort policy attestation are outside local verification.
- [ ] **A15.022** Responsible licensing and cohort AI policy compliance · p12 §11 · LOCAL · **PARTIAL**. Mandated technology used. Evaluator approval and cohort policy attestation are outside local verification.
- [x] **A15.023** Use clear module boundaries and readable names · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.024** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.025** Automated main success-path test · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.026** Automated invalid-input test · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.027** Automated authorization or boundary test · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.028** Automated failure-path test · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.029** Document setup/configuration · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.030** Document design decisions and usage · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.031** Runnable demonstration from documented setup · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.032** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.033** Passing automated tests with captured results · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A15.034** Explain design, demonstrate and make a small requested change · p10–11 §6 15 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required.
- [ ] **A15.035** Meaningful source commits in designated repository · p10–11 §6 15 checklist/acceptance/evidence · GITHUB · **BLOCKED**. Authenticated GitHub as Naik1437. The designated repository returned 404 and no origin is configured. Remote publishing, independent review, protections and workflow runs remain unverified.
- [x] **A15.036** Assessment-specific README/documentation · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.037** Automated test files and captured test run or CI result · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.038** Assessment-appropriate screenshots, recording, collection, logs or live URL · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
