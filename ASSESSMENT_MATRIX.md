# SupplySphere assessment matrix

The company Project 15 v1.0 rubric has five dimensions worth 30, 25, 15, 15 and 15 points. Scores are historical evaluator estimates; the 4 December hosted evidence updates requirement status, not marks. The [assessment audit](PROJECT15_ASSESSOR_AUDIT.csv) preserves all 477 baseline decisions and adds current closure evidence. The [requirements matrix](REQUIREMENTS_MATRIX.csv) contains the matching current statuses.

The remediation rounds were verified on the branch based on `bbccf17`. Follow the checks on [PR #18](https://github.com/Naik1437/SupplySphere/pull/18) for the published head. Runtime counts include the scope of the prior audit. GitHub counts refer to the repository settings and previously checked commits. Local staging proves the Compose overlay with a local CA. A separate managed-hosting demo and backup drill are now documented in [cloud evidence](evidence/cloud-demo-20261204.md). Independent review, approved production promotion and learner demonstration gates remain distinct.

| Assessment | Local or runtime evidence | GitHub evidence | Source confirmed | Partial | Blocked | Pending | Estimated marks |
|---|---:|---:|---:|---:|---:|---:|---:|
| A01 Manufacturing frontend | 23 | 2 | 6 | 1 | 0 | 1 | 90 |
| A02 Manufacturing backend APIs | 24 | 2 | 7 | 1 | 0 | 1 | 95 |
| A03 Supply chain database | 18 | 2 | 16 | 1 | 0 | 1 | 93 |
| A04 Industrial authorization | 22 | 2 | 5 | 1 | 0 | 1 | 90 |
| A05 Python MRP and planning | 16 | 2 | 7 | 1 | 0 | 1 | 91 |
| A06 FastAPI operations analytics | 16 | 2 | 6 | 1 | 0 | 1 | 94 |
| A07 Production workflow engine | 22 | 2 | 4 | 1 | 0 | 2 | 95 |
| A08 Supply chain integrations | 27 | 2 | 4 | 2 | 0 | 1 | 78 |
| A09 Docker manufacturing stack | 20 | 4 | 13 | 1 | 0 | 1 | 91 |
| A10 Git domain governance | 2 | 5 | 4 | 10 | 2 | 1 | 66 |
| A11 Manufacturing CI/CD | 4 | 7 | 4 | 10 | 1 | 1 | 75 |
| A12 Inventory and production testing | 19 | 2 | 10 | 1 | 0 | 1 | 95 |
| A13 Manufacturing API documentation | 18 | 2 | 4 | 1 | 0 | 1 | 93 |
| A14 Manufacturing deployment | 10 | 3 | 4 | 14 | 1 | 1 | 54 |
| A15 Manufacturing incident simulation | 18 | 3 | 11 | 4 | 0 | 2 | 88 |
| **Total** | **259** | **42** | **105** | **50** | **4** | **17** | **1,288/1,500 (85.9%; pre-hosting estimate)** |

## Atomic requirements

A checked row has execution or live GitHub evidence for its stated scope. Source-confirmed rows record implementation or documentation inspected directly. See [verification captures](evidence/gap-closure/README.md) for the remediation runs.

### A01 · Manufacturing frontend

- [x] **A01.001** Procurement dashboard with supplier and PO creation/approval actions · p3–4 §6 01 objective · **VERIFIED RUNTIME**.
- [x] **A01.002** Supplier dashboard with own orders and acknowledgment · p3–4 §6 01 objective · **VERIFIED RUNTIME**.
- [x] **A01.003** Warehouse dashboard with receiving, bins, ledger and material issue · p3–4 §6 01 objective · **VERIFIED RUNTIME**.
- [x] **A01.004** Production planning dashboard with MRP, reservations and capacity · p3–4 §6 01 objective · **VERIFIED RUNTIME**.
- [x] **A01.005** Work order dashboard with release, consumption and output receipt · p3–4 §6 01 objective · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | evidence\gap-closure\final-browser.txt | Positive output is checked against posted issues. A zero-issue order can now be canceled, and a real browser journey still reaches released dispatch.
- [x] **A01.006** Quality inspection dashboard with batch disposition and hold/release · p3–4 §6 01 objective · **VERIFIED RUNTIME**.
- [x] **A01.007** Dispatch dashboard with readiness and shipment action · p3–4 §6 01 objective · **VERIFIED RUNTIME**.
- [x] **A01.008** Executive dashboard using actual operations metrics · p3–4 §6 01 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\browser.txt | Finance analytics reads historical lot balances from ledger events and groups age buckets by base unit. Browser renders the executive reporting path.
- [ ] **A01.009** Responsive React/Next.js App Router + TypeScript + Tailwind or MUI · p2 §4 · **SOURCE CONFIRMED**.
- [ ] **A01.010** TanStack Query and/or Redux Toolkit with schema-based form validation · p2 §4 · **SOURCE CONFIRMED**.
- [x] **A01.011** Semantic controls · p11 §8 · **VERIFIED LOCALLY**.
- [x] **A01.012** Keyboard navigation · p11 §8 · **VERIFIED RUNTIME**.
- [x] **A01.013** Visible validation · p11 §8 · **VERIFIED LOCALLY**.
- [x] **A01.014** Loading state · p11 §8 · **VERIFIED LOCALLY**.
- [x] **A01.015** Empty state · p11 §8 · **VERIFIED LOCALLY**.
- [x] **A01.016** Error state · p11 §8 · **VERIFIED LOCALLY**.
- [x] **A01.017** Responsive layout · p11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\browser.txt | All eight workspaces were opened by keyboard across the six synthetic roles at a 390px viewport without document overflow.
- [ ] **A01.018** Use clear module boundaries and readable names · p3–4 §6 01 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A01.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A01.020** Automated main success-path test · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A01.021** Automated invalid-input test · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A01.022** Automated authorization or boundary test · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A01.023** Automated failure-path test · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A01.024** Document setup/configuration · p3–4 §6 01 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A01.025** Document design decisions and usage · p3–4 §6 01 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A01.026** Runnable demonstration from documented setup · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A01.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A01.028** Passing automated tests with captured results · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A01.029** Explain design, demonstrate and make a small requested change · p3–4 §6 01 checklist/acceptance/evidence · **PENDING**.
- [ ] **A01.030** Meaningful source commits in designated repository · p3–4 §6 01 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A01.031** Assessment-specific README/documentation · p3–4 §6 01 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A01.032** Automated test files and captured test run or CI result · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A01.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p3–4 §6 01 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A02 · Manufacturing backend APIs

- [x] **A02.001** Supplier API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.002** Purchase order API with lines and approval flow · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.003** Goods receipt API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.004** Inventory API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.005** BOM API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.006** Work order API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.007** Material issue API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.008** Quality API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [x] **A02.009** Dispatch API · p4 §6 02 objective · **VERIFIED RUNTIME**.
- [ ] **A02.010** Node.js Express modular REST API · p2 §4 · **SOURCE CONFIRMED**.
- [ ] **A02.011** Document service entity ownership and prevent duplication of authoritative data · p3 §5 · **SOURCE CONFIRMED**.
- [x] **A02.012** Consistent API response envelope · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A02.013** Consistent error envelope · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A02.014** Pagination · p3 §5; 11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | Scoped item and supplier endpoints page past record 100. Procurement and finished-item selectors use paged options. The legacy catalog remains a setup preview.
- [x] **A02.015** Filtering · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A02.016** Request IDs and correlation · p3 §5; 11 §8 · **VERIFIED RUNTIME**.
- [ ] **A02.017** Versioned API · p3 §5 · **SOURCE CONFIRMED**.
- [x] **A02.018** Server-side untrusted input validation · p3 §5; 11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | API tests reject a past PO due date, invalid delivery detail replay and unsupported finished output.
- [x] **A02.019** Least privilege and sensitive record log redaction · p11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | evidence\gap-closure\final-upgrade.txt | evidence\gap-closure\final-schema.txt | The eighth migration revokes default access and grants only the runtime tables and write columns required. PostgreSQL confirmed that the application can advance a purchase but cannot change user roles, edit stock directly, or read migration history. Log redaction still passes.
- [ ] **A02.020** Use clear module boundaries and readable names · p4 §6 02 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A02.021** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A02.022** Automated main success-path test · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A02.023** Automated invalid-input test · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A02.024** Automated authorization or boundary test · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A02.025** Automated failure-path test · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A02.026** Document setup/configuration · p4 §6 02 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A02.027** Document design decisions and usage · p4 §6 02 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A02.028** Runnable demonstration from documented setup · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A02.029** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p4 §6 02 checklist/acceptance/evidence · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\upgrade-invariants.txt | PostgreSQL and API suites verify different request UUIDs for one delivery yield one receipt, lot and ledger movement. Conflicting details fail and supplier duplicate events remain covered.
- [x] **A02.030** Passing automated tests with captured results · p4 §6 02 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A02.031** Explain design, demonstrate and make a small requested change · p4 §6 02 checklist/acceptance/evidence · **PENDING**.
- [ ] **A02.032** Meaningful source commits in designated repository · p4 §6 02 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A02.033** Assessment-specific README/documentation · p4 §6 02 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A02.034** Automated test files and captured test run or CI result · p4 §6 02 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A02.035** Assessment-appropriate screenshots, recording, collection, logs or live URL · p4 §6 02 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A03 · Supply chain database

- [ ] **A03.001** Warehouse model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.002** Bin model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.003** Item model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.004** Unit model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.005** Supplier model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.006** Purchase line model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.007** Stock ledger model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.008** BOM version model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.009** Batch model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.010** Work order model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [ ] **A03.011** Quality result model · p4–5 §6 03 objective · **SOURCE CONFIRMED**.
- [x] **A03.012** Concurrency control where relevant · p4–5 §6 03 checklist · **VERIFIED RUNTIME**.
- [x] **A03.013** Duplicate requests/events where relevant · p4–5 §6 03 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\upgrade-invariants.txt | PostgreSQL and API suites verify different request UUIDs for one delivery yield one receipt, lot and ledger movement. Conflicting details fail and supplier duplicate events remain covered.
- [x] **A03.014** Transaction boundaries where relevant · p4–5 §6 03 checklist · **VERIFIED RUNTIME**.
- [x] **A03.015** Safe retry behavior where relevant · p4–5 §6 03 checklist · **VERIFIED RUNTIME**.
- [ ] **A03.016** PostgreSQL and documented ORM/query-layer justification · p2 §4 · **SOURCE CONFIRMED**.
- [x] **A03.017** Foreign-key, unique and check constraints · p3 §5; 11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\upgrade-invariants.txt | evidence\gap-closure\schema-drift.txt | evidence\gap-closure\postgres.txt | Seventh migration applied to a seeded prior database with no mismatches. PostgreSQL posts ledger deltas, preserves constraints and denies runtime balance-only changes.
- [x] **A03.018** Atomic transactions and documented concurrency control · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A03.019** Indexes based on query patterns · p11 §8 · **VERIFIED RUNTIME**.
- [x] **A03.020** Avoid N+1 queries · p11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | 43-lot regression: 18 reserve SQL statements, 19 issue SQL statements, and 40 + 3 trace rows. Batch traces page the reservation and inspection lists. List-query ceilings still pass.
- [x] **A03.021** Evidence for significant performance claims · p11 §8 · **VERIFIED RUNTIME**.
- [x] **A03.022** Explicit state transitions and important audit history · p11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\upgrade-invariants.txt | evidence\gap-closure\schema-drift.txt | evidence\gap-closure\postgres.txt | Seventh migration applied to a seeded prior database with no mismatches. PostgreSQL posts ledger deltas, preserves constraints and denies runtime balance-only changes.
- [ ] **A03.023** Use clear module boundaries and readable names · p4–5 §6 03 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A03.024** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A03.025** Automated main success-path test · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A03.026** Automated invalid-input test · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A03.027** Automated authorization or boundary test · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A03.028** Automated failure-path test · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A03.029** Document setup/configuration · p4–5 §6 03 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A03.030** Document design decisions and usage · p4–5 §6 03 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A03.031** Runnable demonstration from documented setup · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A03.032** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED LOCALLY**. evidence\gap-closure\upgrade-invariants.txt | evidence\gap-closure\schema-drift.txt | evidence\gap-closure\postgres.txt | Seventh migration applied to a seeded prior database with no mismatches. PostgreSQL posts ledger deltas, preserves constraints and denies runtime balance-only changes.
- [x] **A03.033** Passing automated tests with captured results · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A03.034** Explain design, demonstrate and make a small requested change · p4–5 §6 03 checklist/acceptance/evidence · **PENDING**.
- [ ] **A03.035** Meaningful source commits in designated repository · p4–5 §6 03 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A03.036** Assessment-specific README/documentation · p4–5 §6 03 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A03.037** Automated test files and captured test run or CI result · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A03.038** Assessment-appropriate screenshots, recording, collection, logs or live URL · p4–5 §6 03 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A04 · Industrial authorization

- [x] **A04.001** Plant permissions · p5 §6 04 objective · **VERIFIED RUNTIME**.
- [x] **A04.002** Warehouse permissions · p5 §6 04 objective · **VERIFIED RUNTIME**.
- [x] **A04.003** Department permissions · p5 §6 04 objective · **VERIFIED RUNTIME**.
- [x] **A04.004** Supplier portal access with resource ownership · p5 §6 04 objective · **VERIFIED RUNTIME**.
- [x] **A04.005** Approval limits · p5 §6 04 objective · **VERIFIED RUNTIME**.
- [x] **A04.006** Auditable stock adjustments · p5 §6 04 objective · **VERIFIED RUNTIME**.
- [x] **A04.007** Concurrency control where relevant · p5 §6 04 checklist · **VERIFIED RUNTIME**.
- [x] **A04.008** Duplicate requests/events where relevant · p5 §6 04 checklist · **VERIFIED RUNTIME**.
- [x] **A04.009** Transaction boundaries where relevant · p5 §6 04 checklist · **VERIFIED RUNTIME**.
- [x] **A04.010** Safe retry behavior where relevant · p5 §6 04 checklist · **VERIFIED RUNTIME**.
- [ ] **A04.011** JWT/session authentication · p3 §4 · **SOURCE CONFIRMED**.
- [x] **A04.012** Refresh token rotation · p3 §4 · **VERIFIED RUNTIME**.
- [x] **A04.013** Revocation · p3 §4 · **VERIFIED RUNTIME**.
- [x] **A04.014** RBAC · p3 §4 · **VERIFIED RUNTIME**.
- [x] **A04.015** Resource-level authorization · p3 §4 · **VERIFIED RUNTIME**. evidence\gap-closure\final-postgres.txt | Scoped API checks and database-level attempts to alter user roles passed under the actual runtime role.
- [ ] **A04.016** Use clear module boundaries and readable names · p5 §6 04 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A04.017** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A04.018** Automated main success-path test · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A04.019** Automated invalid-input test · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A04.020** Automated authorization or boundary test · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A04.021** Automated failure-path test · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A04.022** Document setup/configuration · p5 §6 04 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A04.023** Document design decisions and usage · p5 §6 04 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A04.024** Runnable demonstration from documented setup · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A04.025** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A04.026** Passing automated tests with captured results · p5 §6 04 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A04.027** Explain design, demonstrate and make a small requested change · p5 §6 04 checklist/acceptance/evidence · **PENDING**.
- [ ] **A04.028** Meaningful source commits in designated repository · p5 §6 04 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A04.029** Assessment-specific README/documentation · p5 §6 04 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A04.030** Automated test files and captured test run or CI result · p5 §6 04 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A04.031** Assessment-appropriate screenshots, recording, collection, logs or live URL · p5 §6 04 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A05 · Python MRP and planning

- [x] **A05.001** Material requirements planning · p5–6 §6 05 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\static-and-python.txt | evidence\gap-closure\browser.txt | Express coalesces 201 inbound rows by day and applies lead-time fallback. HTTPX and browser verification cover need-by shortage, horizon shortage, date warnings, and planning calculations.
- [x] **A05.002** Reorder points · p5–6 §6 05 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\static-and-python.txt | evidence\gap-closure\browser.txt | Express coalesces 201 inbound rows by day and applies lead-time fallback. HTTPX and browser verification cover need-by shortage, horizon shortage, date warnings, and planning calculations.
- [x] **A05.003** Demand forecast baseline · p5–6 §6 05 objective · **VERIFIED RUNTIME**.
- [x] **A05.004** Production capacity · p5–6 §6 05 objective · **VERIFIED RUNTIME**.
- [x] **A05.005** Shortage reporting · p5–6 §6 05 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\static-and-python.txt | evidence\gap-closure\browser.txt | Express coalesces 201 inbound rows by day and applies lead-time fallback. HTTPX and browser verification cover need-by shortage, horizon shortage, date warnings, and planning calculations.
- [ ] **A05.006** Explainable planning assumptions · p5–6 §6 05 objective · **SOURCE CONFIRMED**.
- [ ] **A05.007** Sample input and output · p5–6 §6 05 checklist · **SOURCE CONFIRMED**.
- [x] **A05.008** Data validation · p5–6 §6 05 checklist · **VERIFIED LOCALLY**.
- [x] **A05.009** Error handling · p5–6 §6 05 checklist · **VERIFIED RUNTIME**.
- [x] **A05.010** Small performance or correctness benchmark · p5–6 §6 05 checklist · **VERIFIED LOCALLY**.
- [ ] **A05.011** Python 3 FastAPI Pydantic pytest · p2 §4 · **SOURCE CONFIRMED**.
- [ ] **A05.012** Use clear module boundaries and readable names · p5–6 §6 05 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A05.013** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A05.014** Automated main success-path test · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A05.015** Automated invalid-input test · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A05.016** Automated authorization or boundary test · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A05.017** Automated failure-path test · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A05.018** Document setup/configuration · p5–6 §6 05 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A05.019** Document design decisions and usage · p5–6 §6 05 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A05.020** Runnable demonstration from documented setup · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A05.021** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\static-and-python.txt | evidence\gap-closure\browser.txt | Express coalesces 201 inbound rows by day and applies lead-time fallback. HTTPX and browser verification cover need-by shortage, horizon shortage, date warnings, and planning calculations.
- [x] **A05.022** Passing automated tests with captured results · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A05.023** Explain design, demonstrate and make a small requested change · p5–6 §6 05 checklist/acceptance/evidence · **PENDING**.
- [ ] **A05.024** Meaningful source commits in designated repository · p5–6 §6 05 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A05.025** Assessment-specific README/documentation · p5–6 §6 05 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A05.026** Automated test files and captured test run or CI result · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A05.027** Assessment-appropriate screenshots, recording, collection, logs or live URL · p5–6 §6 05 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A06 · FastAPI operations analytics

- [x] **A06.001** Supplier performance reporting endpoint · p6 §6 06 objective · **VERIFIED RUNTIME**.
- [x] **A06.002** Inventory aging reporting endpoint · p6 §6 06 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\browser.txt | Finance analytics reads historical lot balances from ledger events and groups age buckets by base unit. Browser renders the executive reporting path.
- [x] **A06.003** Production yield reporting endpoint · p6 §6 06 objective · **VERIFIED RUNTIME**.
- [x] **A06.004** Order fulfillment reporting endpoint · p6 §6 06 objective · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | Production-order dispatch honors dated cancellation and shipment cutoffs. A historical order was open before cancellation and excluded at cancellation. Customer-order fulfillment remains outside the documented production-order metric.
- [x] **A06.005** Downtime reporting endpoint · p6 §6 06 objective · **VERIFIED RUNTIME**.
- [ ] **A06.006** Sample input and output · p6 §6 06 checklist · **SOURCE CONFIRMED**.
- [x] **A06.007** Data validation · p6 §6 06 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\static-and-python.txt | Express validates FastAPI output against typed metric contracts. The live API regression rejects an invalid 200 JSON response with a safe 502. HTTPX exercises request validation.
- [x] **A06.008** Error handling · p6 §6 06 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\static-and-python.txt | Express validates FastAPI output against typed metric contracts. The live API regression rejects an invalid 200 JSON response with a safe 502. HTTPX exercises request validation.
- [x] **A06.009** Small performance or correctness benchmark · p6 §6 06 checklist · **VERIFIED LOCALLY**.
- [ ] **A06.010** Python 3 FastAPI Pydantic HTTPX/pytest · p2–3 §4 · **SOURCE CONFIRMED**.
- [ ] **A06.011** Use clear module boundaries and readable names · p6 §6 06 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A06.012** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A06.013** Automated main success-path test · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A06.014** Automated invalid-input test · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A06.015** Automated authorization or boundary test · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A06.016** Automated failure-path test · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A06.017** Document setup/configuration · p6 §6 06 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A06.018** Document design decisions and usage · p6 §6 06 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A06.019** Runnable demonstration from documented setup · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A06.020** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p6 §6 06 checklist/acceptance/evidence · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | The backend reconstructs the production cohort at the cutoff. Downtime uses event dates, includes later-canceled orders and shows undocumented legacy minutes only in all-time reporting. The PostgreSQL/FastAPI regression exercised both the window and legacy cases.
- [x] **A06.021** Passing automated tests with captured results · p6 §6 06 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A06.022** Explain design, demonstrate and make a small requested change · p6 §6 06 checklist/acceptance/evidence · **PENDING**.
- [ ] **A06.023** Meaningful source commits in designated repository · p6 §6 06 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A06.024** Assessment-specific README/documentation · p6 §6 06 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A06.025** Automated test files and captured test run or CI result · p6 §6 06 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A06.026** Assessment-appropriate screenshots, recording, collection, logs or live URL · p6 §6 06 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A07 · Production workflow engine

- [x] **A07.001** BOM validation · p6–7 §6 07 objective · **VERIFIED RUNTIME**.
- [x] **A07.002** Material reservation · p6–7 §6 07 objective · **VERIFIED RUNTIME**.
- [x] **A07.003** Work order release · p6–7 §6 07 objective · **VERIFIED RUNTIME**.
- [x] **A07.004** Material consumption · p6–7 §6 07 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\browser.txt | Real PostgreSQL tests reject positive output after zero and insufficient issue, preserve rollback, and trace valid output through hold, inspection, release and dispatch.
- [x] **A07.005** Output receipt · p6–7 §6 07 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\browser.txt | Real PostgreSQL tests reject positive output after zero and insufficient issue, preserve rollback, and trace valid output through hold, inspection, release and dispatch.
- [x] **A07.006** Quality hold · p6–7 §6 07 objective · **VERIFIED RUNTIME**.
- [x] **A07.007** Quality release · p6–7 §6 07 objective · **VERIFIED RUNTIME**.
- [x] **A07.008** Dispatch readiness · p6–7 §6 07 objective · **VERIFIED RUNTIME**.
- [x] **A07.009** Capstone: stock ledger accuracy · p6–7 §6 07 objective; p11 §7 · **VERIFIED LOCALLY**. evidence\gap-closure\upgrade-invariants.txt | evidence\gap-closure\schema-drift.txt | evidence\gap-closure\postgres.txt | Seventh migration applied to a seeded prior database with no mismatches. PostgreSQL posts ledger deltas, preserves constraints and denies runtime balance-only changes.
- [x] **A07.010** Capstone: batch traceability · p6–7 §6 07 objective; p11 §7 · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | Output, release and dispatch require matching issue postings and accepted receipt lineage. A synthetic legacy batch missing that lineage was blocked and its stock preserved.
- [ ] **A07.011** Capstone: controlled evaluator edge case · p6–7 §6 07 objective; p11 §7 · **PENDING**.
- [x] **A07.012** Concurrency control where relevant · p6–7 §6 07 checklist · **VERIFIED RUNTIME**.
- [x] **A07.013** Duplicate requests/events where relevant · p6–7 §6 07 checklist · **VERIFIED RUNTIME**.
- [x] **A07.014** Transaction boundaries where relevant · p6–7 §6 07 checklist · **VERIFIED RUNTIME**.
- [x] **A07.015** Safe retry behavior where relevant · p6–7 §6 07 checklist · **VERIFIED RUNTIME**.
- [ ] **A07.016** Use clear module boundaries and readable names · p6–7 §6 07 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A07.017** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A07.018** Automated main success-path test · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A07.019** Automated invalid-input test · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A07.020** Automated authorization or boundary test · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A07.021** Automated failure-path test · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A07.022** Document setup/configuration · p6–7 §6 07 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A07.023** Document design decisions and usage · p6–7 §6 07 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A07.024** Runnable demonstration from documented setup · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A07.025** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\browser.txt | Real PostgreSQL tests reject positive output after zero and insufficient issue, preserve rollback, and trace valid output through hold, inspection, release and dispatch.
- [x] **A07.026** Passing automated tests with captured results · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A07.027** Explain design, demonstrate and make a small requested change · p6–7 §6 07 checklist/acceptance/evidence · **PENDING**.
- [ ] **A07.028** Meaningful source commits in designated repository · p6–7 §6 07 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A07.029** Assessment-specific README/documentation · p6–7 §6 07 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A07.030** Automated test files and captured test run or CI result · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A07.031** Assessment-appropriate screenshots, recording, collection, logs or live URL · p6–7 §6 07 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A08 · Supply chain integrations

- [x] **A08.001** Supplier API mock (mock explicitly required) · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.002** Real shipping provider sandbox · p7 §6 08 objective · **VERIFIED RUNTIME**. evidence/a08-shippo-live-20261204.md | Authenticated external Shippo GET for official SHIPPO_TRANSIT and SHIPPO_DELIVERED returned normalized in_transit/delivered with mode=test on live be96635. No real label or shipment.
- [x] **A08.003** Barcode scanning interface · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.004** QR scanning interface · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.005** CSV import · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.006** CSV export · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.007** EDI-like import · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.008** EDI-like export · p7 §6 08 objective · **VERIFIED RUNTIME**.
- [x] **A08.009** Concurrency control where relevant · p7 §6 08 checklist · **VERIFIED RUNTIME**.
- [x] **A08.010** Duplicate requests/events where relevant · p7 §6 08 checklist · **VERIFIED RUNTIME**.
- [x] **A08.011** Transaction boundaries where relevant · p7 §6 08 checklist · **VERIFIED RUNTIME**.
- [x] **A08.012** Safe retry behavior where relevant · p7 §6 08 checklist · **VERIFIED RUNTIME**.
- [x] **A08.013** Integration timeouts · p2 §3; 11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | Provider tests confirm an oversized body is canceled mid-stream, bounded timeouts still map to safe errors, and retry deadlines hold. Real EasyPost authentication is tracked separately.
- [x] **A08.014** Integration retries · p2 §3; 11 §8 · **VERIFIED LOCALLY**.
- [x] **A08.015** Integration authentication · p2 §3 · **VERIFIED LOCALLY**. evidence/a08-shippo-live-20261204.md | Shared provider tests map 401/403; Shippo tests reject missing/live key and unauthorized roles; two real authorized Shippo test responses on live be96635.
- [x] **A08.016** Webhook verification · p2 §3 · **VERIFIED RUNTIME**.
- [x] **A08.017** Idempotency · p2 §3; 11 §8 · **VERIFIED RUNTIME**.
- [x] **A08.018** Duplicate events · p11 §8 · **VERIFIED RUNTIME**.
- [ ] **A08.019** Dependency outage handling · p11 §8 · **PARTIAL**. evidence/a08-shippo-live-20261204.md | Provider failure and retry handling tested against injected responses; live authorized test success observed, but no real Shippo outage/recovery drill.
- [x] **A08.020** Do not blindly retry non-idempotent calls · p11 §8 · **VERIFIED LOCALLY**.
- [ ] **A08.021** Use clear module boundaries and readable names · p7 §6 08 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A08.022** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A08.023** Automated main success-path test · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A08.024** Automated invalid-input test · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A08.025** Automated authorization or boundary test · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A08.026** Automated failure-path test · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A08.027** Document setup/configuration · p7 §6 08 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A08.028** Document design decisions and usage · p7 §6 08 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A08.029** Runnable demonstration from documented setup · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A08.030** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**. evidence/a08-shippo-live-20261204.md | Prior local scanner/exchange evidence plus live server-validated Shippo test responses on be96635 establish backend-enforced behavior.
- [x] **A08.031** Passing automated tests with captured results · p7 §6 08 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A08.032** Explain design, demonstrate and make a small requested change · p7 §6 08 checklist/acceptance/evidence · **PENDING**.
- [ ] **A08.033** Meaningful source commits in designated repository · p7 §6 08 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A08.034** Assessment-specific README/documentation · p7 §6 08 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A08.035** Automated test files and captured test run or CI result · p7 §6 08 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A08.036** Assessment-appropriate screenshots, recording, collection, logs or live URL · p7 §6 08 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A09 · Docker manufacturing stack

- [ ] **A09.001** Containerize Next.js UI · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [ ] **A09.002** Containerize Express API · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [ ] **A09.003** Containerize FastAPI planning service · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [ ] **A09.004** Containerize FastAPI analytics service · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [ ] **A09.005** Containerize PostgreSQL · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [ ] **A09.006** Containerize Redis · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [ ] **A09.007** Containerize worker processes · p7–8 §6 09 objective · **SOURCE CONFIRMED**.
- [x] **A09.008** Container health checks · p7–8 §6 09 objective · **VERIFIED RUNTIME**.
- [x] **A09.009** Persistent storage · p7–8 §6 09 objective · **VERIFIED RUNTIME**.
- [x] **A09.010** Reproducible local configuration · p7–8 §6 09 checklist · **VERIFIED RUNTIME**.
- [x] **A09.011** Reproducible staging configuration · p7–8 §6 09 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\staging-local.txt | The staging overlays started as a separate local project with its own volumes and loopback HTTPS. Synthetic finance smoke, readiness recovery, and restore ran on this project. Hosted deployment is a separate gate.
- [x] **A09.012** Reproducible production-like configuration · p7–8 §6 09 checklist · **VERIFIED RUNTIME**.
- [x] **A09.013** No committed secrets · p7–8 §6 09 checklist · **VERIFIED ON GITHUB**.
- [ ] **A09.014** Redis and BullMQ or suitable Python job mechanism · p2–3 §4 · **SOURCE CONFIRMED**.
- [x] **A09.015** Retry-safe idempotent background jobs · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A09.016** Failed job tracking and controlled recovery · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A09.017** Health/readiness endpoints · p3 §5 · **VERIFIED RUNTIME**.
- [x] **A09.018** Structured logs · p3 §5; 11 §8 · **VERIFIED RUNTIME**.
- [x] **A09.019** Basic actionable metrics and errors · p3 §5; 11 §8 · **VERIFIED LOCALLY**. evidence\gap-closure\staging-local.txt | Readiness returned safe 503 during a calculation outage and recovered to 200. The authenticated local metrics endpoint returned outbox state counters.
- [x] **A09.020** Graceful shutdown · p3 §5 · **VERIFIED LOCALLY**.
- [x] **A09.021** Process restart recovery · p11 §8 · **VERIFIED RUNTIME**.
- [x] **A09.022** Safe .env.example only; no secrets committed · p3 §5; 12 §11–12 · **VERIFIED ON GITHUB**.
- [ ] **A09.023** Typed contracts, lint/format and documented configuration · p11 §8 · **SOURCE CONFIRMED**.
- [ ] **A09.024** Use clear module boundaries and readable names · p7–8 §6 09 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A09.025** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A09.026** Automated main success-path test · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A09.027** Automated invalid-input test · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A09.028** Automated authorization or boundary test · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A09.029** Automated failure-path test · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A09.030** Document setup/configuration · p7–8 §6 09 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A09.031** Document design decisions and usage · p7–8 §6 09 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A09.032** Runnable demonstration from documented setup · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A09.033** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A09.034** Passing automated tests with captured results · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A09.035** Explain design, demonstrate and make a small requested change · p7–8 §6 09 checklist/acceptance/evidence · **PENDING**.
- [ ] **A09.036** Meaningful source commits in designated repository · p7–8 §6 09 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A09.037** Assessment-specific README/documentation · p7–8 §6 09 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A09.038** Automated test files and captured test run or CI result · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A09.039** Assessment-appropriate screenshots, recording, collection, logs or live URL · p7–8 §6 09 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A10 · Git domain governance

- [ ] **A10.001** Domain ownership · p8 §6 10 objective · **PARTIAL**.
- [x] **A10.002** Protected branches · p8 §6 10 objective · **VERIFIED ON GITHUB**.
- [ ] **A10.003** Reviewed inventory changes · p8 §6 10 objective · **BLOCKED**.
- [ ] **A10.004** Reviewed ledger changes · p8 §6 10 objective · **BLOCKED**.
- [x] **A10.005** Migration sequencing · p8 §6 10 objective · **VERIFIED LOCALLY**.
- [x] **A10.006** Release tags · p8 §6 10 objective · **VERIFIED ON GITHUB**.
- [ ] **A10.007** Git and GitHub source with meaningful history · p3 §4; 11 §9; 12 §12 · **PARTIAL**.
- [x] **A10.008** No secrets or original company confidential files on public repo · p12 §11–13; directive §5 · **VERIFIED ON GITHUB**.
- [ ] **A10.009** Use clear module boundaries and readable names · p8 §6 10 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A10.010** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.011** Automated main success-path test · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.012** Automated invalid-input test · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.013** Automated authorization or boundary test · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.014** Automated failure-path test · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.015** Document setup/configuration · p8 §6 10 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A10.016** Document design decisions and usage · p8 §6 10 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A10.017** Runnable demonstration from documented setup · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.018** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [x] **A10.019** Passing automated tests with captured results · p8 §6 10 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A10.020** Explain design, demonstrate and make a small requested change · p8 §6 10 checklist/acceptance/evidence · **PENDING**.
- [ ] **A10.021** Meaningful source commits in designated repository · p8 §6 10 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A10.022** Assessment-specific README/documentation · p8 §6 10 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A10.023** Automated test files and captured test run or CI result · p8 §6 10 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A10.024** Assessment-appropriate screenshots, recording, collection, logs or live URL · p8 §6 10 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A11 · Manufacturing CI/CD

- [x] **A11.001** Automated tests in GitHub Actions · p8–9 §6 11 objective · **VERIFIED ON GITHUB**.
- [x] **A11.002** Schema checks · p8–9 §6 11 objective · **VERIFIED ON GITHUB**.
- [x] **A11.003** Security scans · p8–9 §6 11 objective · **VERIFIED ON GITHUB**.
- [x] **A11.004** Docker builds · p8–9 §6 11 objective · **VERIFIED ON GITHUB**.
- [ ] **A11.005** Staging deployment · p8–9 §6 11 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | A live HTTPS demonstration is independently reachable on Render with Neon, worker and both Python health probes. It is not an approved staging Environment. Remaining: Configure separate approved staging and production Environments and promotion.
- [ ] **A11.006** Approval-based releases · p8–9 §6 11 objective · **BLOCKED**.
- [x] **A11.007** Reproducible local configuration · p8–9 §6 11 checklist · **VERIFIED RUNTIME**.
- [x] **A11.008** Reproducible staging configuration · p8–9 §6 11 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\staging-local.txt | The staging overlays started as a separate local project with its own volumes and loopback HTTPS. Synthetic finance smoke, readiness recovery, and restore ran on this project. Hosted deployment is a separate gate.
- [x] **A11.009** Reproducible production-like configuration · p8–9 §6 11 checklist · **VERIFIED RUNTIME**.
- [x] **A11.010** No committed secrets · p8–9 §6 11 checklist · **VERIFIED ON GITHUB**.
- [ ] **A11.011** GitHub Actions workflow files and CI/CD run evidence · p11 §9 · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [ ] **A11.012** Use clear module boundaries and readable names · p8–9 §6 11 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A11.013** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p8–9 §6 11 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A11.014** Automated main success-path test · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [ ] **A11.015** Automated invalid-input test · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [ ] **A11.016** Automated authorization or boundary test · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [ ] **A11.017** Automated failure-path test · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [ ] **A11.018** Document setup/configuration · p8–9 §6 11 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A11.019** Document design decisions and usage · p8–9 §6 11 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A11.020** Runnable demonstration from documented setup · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [ ] **A11.021** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.
- [x] **A11.022** Passing automated tests with captured results · p8–9 §6 11 checklist/acceptance/evidence · **VERIFIED ON GITHUB**. evidence/cloud-demo-20261204.md | Exact deployed commit d5ca5f9: all 6 checks passed; release gate positive/negative tests and 244 API/unit/UI tests, 20 Python tests, 4 browser journeys, 69 Newman assertions.
- [ ] **A11.023** Explain design, demonstrate and make a small requested change · p8–9 §6 11 checklist/acceptance/evidence · **PENDING**.
- [ ] **A11.024** Meaningful source commits in designated repository · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A11.025** Assessment-specific README/documentation · p8–9 §6 11 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A11.026** Automated test files and captured test run or CI result · p8–9 §6 11 checklist/acceptance/evidence · **VERIFIED ON GITHUB**. evidence/cloud-demo-20261204.md | Exact deployed commit d5ca5f9 CI and cloud smoke succeeded; see linked Actions jobs.
- [ ] **A11.027** Assessment-appropriate screenshots, recording, collection, logs or live URL · p8–9 §6 11 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Local staging and an unprivileged release-script rehearsal ran. The stubbed migration failure preserved the previous release pointer. GitHub Environment approval and actual hosted promotion remain blocked.

### A12 · Inventory and production testing

- [x] **A12.001** Concurrent stock reservations · p9 §6 12 objective · **VERIFIED RUNTIME**.
- [x] **A12.002** BOM quantity calculations · p9 §6 12 objective · **VERIFIED RUNTIME**.
- [x] **A12.003** Unit conversions · p9 §6 12 objective · **VERIFIED RUNTIME**.
- [x] **A12.004** Duplicate goods receipts · p9 §6 12 objective · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\upgrade-invariants.txt | PostgreSQL and API suites verify different request UUIDs for one delivery yield one receipt, lot and ledger movement. Conflicting details fail and supplier duplicate events remain covered.
- [x] **A12.005** Batch traceability · p9 §6 12 objective · **VERIFIED LOCALLY**. evidence\gap-closure\final-postgres.txt | The 43-lot regression verified two pages of traceable receipts and bounded SQL statements for material reserve/issue. A legacy untraceable batch was blocked.
- [x] **A12.006** Quality holds · p9 §6 12 objective · **VERIFIED RUNTIME**.
- [x] **A12.007** Concurrency control where relevant · p9 §6 12 checklist · **VERIFIED RUNTIME**.
- [x] **A12.008** Duplicate requests/events where relevant · p9 §6 12 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\upgrade-invariants.txt | PostgreSQL and API suites verify different request UUIDs for one delivery yield one receipt, lot and ledger movement. Conflicting details fail and supplier duplicate events remain covered.
- [x] **A12.009** Transaction boundaries where relevant · p9 §6 12 checklist · **VERIFIED RUNTIME**.
- [x] **A12.010** Safe retry behavior where relevant · p9 §6 12 checklist · **VERIFIED RUNTIME**.
- [ ] **A12.011** Jest or Vitest · p3 §4 · **SOURCE CONFIRMED**.
- [ ] **A12.012** React Testing Library · p3 §4 · **SOURCE CONFIRMED**.
- [ ] **A12.013** Supertest · p3 §4 · **SOURCE CONFIRMED**.
- [ ] **A12.014** pytest · p2–3 §4 · **SOURCE CONFIRMED**.
- [ ] **A12.015** HTTPX · p3 §4 · **SOURCE CONFIRMED**.
- [ ] **A12.016** Playwright · p3 §4 · **SOURCE CONFIRMED**.
- [x] **A12.017** Unit/API/integration/end-to-end/security/failure-path coverage · p2 §3 · **VERIFIED RUNTIME**.
- [ ] **A12.018** Use clear module boundaries and readable names · p9 §6 12 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A12.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A12.020** Automated main success-path test · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A12.021** Automated invalid-input test · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A12.022** Automated authorization or boundary test · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A12.023** Automated failure-path test · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A12.024** Document setup/configuration · p9 §6 12 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A12.025** Document design decisions and usage · p9 §6 12 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A12.026** Runnable demonstration from documented setup · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A12.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p9 §6 12 checklist/acceptance/evidence · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\browser.txt | Real PostgreSQL tests reject positive output after zero and insufficient issue, preserve rollback, and trace valid output through hold, inspection, release and dispatch.
- [x] **A12.028** Passing automated tests with captured results · p9 §6 12 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A12.029** Explain design, demonstrate and make a small requested change · p9 §6 12 checklist/acceptance/evidence · **PENDING**.
- [ ] **A12.030** Meaningful source commits in designated repository · p9 §6 12 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A12.031** Assessment-specific README/documentation · p9 §6 12 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A12.032** Automated test files and captured test run or CI result · p9 §6 12 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A12.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p9 §6 12 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A13 · Manufacturing API documentation

- [x] **A13.001** Supplier contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.002** Purchasing contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.003** Receipt contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.004** Inventory contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.005** BOM contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.006** Production contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.007** Quality contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.008** Dispatch contracts · p9 §6 13 objective · **VERIFIED RUNTIME**.
- [x] **A13.009** OpenAPI/Swagger · p3 §4; 11 §9 · **VERIFIED LOCALLY**. evidence\gap-closure\static-and-python.txt | evidence\gap-closure\postgres.txt | evidence\gap-closure\newman.txt | The artifacts match their generators, 413 and 504 responses are documented, emitted error paths are exercised, and Newman passed.
- [x] **A13.010** Postman collection · p3 §4; 11 §9 · **VERIFIED RUNTIME**.
- [ ] **A13.011** Use clear module boundaries and readable names · p9 §6 13 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A13.012** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A13.013** Automated main success-path test · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A13.014** Automated invalid-input test · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A13.015** Automated authorization or boundary test · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A13.016** Automated failure-path test · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A13.017** Document setup/configuration · p9 §6 13 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A13.018** Document design decisions and usage · p9 §6 13 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A13.019** Runnable demonstration from documented setup · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A13.020** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A13.021** Passing automated tests with captured results · p9 §6 13 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A13.022** Explain design, demonstrate and make a small requested change · p9 §6 13 checklist/acceptance/evidence · **PENDING**.
- [ ] **A13.023** Meaningful source commits in designated repository · p9 §6 13 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A13.024** Assessment-specific README/documentation · p9 §6 13 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A13.025** Automated test files and captured test run or CI result · p9 §6 13 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A13.026** Assessment-appropriate screenshots, recording, collection, logs or live URL · p9 §6 13 checklist/acceptance/evidence · **VERIFIED RUNTIME**.

### A14 · Manufacturing deployment

- [x] **A14.001** Deploy to cloud VM or managed hosting · p10 §6 14 objective · **VERIFIED RUNTIME**. evidence/cloud-demo-20261204.md | Render free managed service deployed exact d5ca5f9. HTTPS browser login, seeded PostgreSQL records, Caddy and both Python probes succeeded; worker readiness required before ingress.
- [ ] **A14.002** Private database access · p10 §6 14 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | Hosted runtime uses restricted PostgreSQL role and TLS; only Caddy gateway binds public port and other app processes use loopback. Neon uses a TLS-authenticated public endpoint, not an independently verified private network. Remaining: Private network/isolation and externally tested private ports remain unverified.
- [ ] **A14.003** Backup · p10 §6 14 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | Encrypted AES-256-GCM logical export of hosted synthetic demo verified decryption; 25 table datasets and 8 migration files, no password hashes or sessions. Provider recovery branch verified. Separate private copy retained. Remaining: Automated scheduled backups, retention policy, full pg_dump and separately controlled production backup target remain outstanding.
- [x] **A14.004** Restore · p10 §6 14 objective · **VERIFIED RUNTIME**. evidence/cloud-demo-20261204.md | Separate Neon recovery branch matched 26 source table counts and business checksums. Decrypted 25-table logical export re-imported 75 rows into an isolated rehearsal schema; 25/25 checksums matched, zero ledger mismatches, no sessions restored.
- [ ] **A14.005** Monitoring · p10 §6 14 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | Render live application/build logs, memory metrics (about 305 MiB of 512 MiB), public readiness and health probes observed. Remaining: Continuous external availability monitoring, alert/failure/recovery evidence and backup freshness monitoring remain outstanding.
- [ ] **A14.006** Secure supplier integrations · p10 §6 14 objective · **BLOCKED**.
- [ ] **A14.007** Controlled migrations · p10 §6 14 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | Eight migrations applied successfully before API/worker readiness and gateway ingress on Render. Existing local failure tests preserve old release pointer. Remaining: Formal approval-gated production promotion and hosted failed-migration recovery remain unverified.
- [x] **A14.008** DNS · p10 §6 14 objective · **VERIFIED RUNTIME**. evidence/cloud-demo-20261204.md | Render-assigned public hostname resolved in browser and served the intended SupplySphere application over HTTPS.
- [ ] **A14.009** HTTPS · p10 §6 14 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | HTTPS browser sign-in and readiness worked without a browser certificate warning; secure cookies enabled in startup configuration. Remaining: Separate certificate metadata and full hosted secure-cookie/header evidence remain unverified.
- [ ] **A14.010** Reverse proxy · p10 §6 14 objective · **PARTIAL**. evidence/cloud-demo-20261204.md | Caddy started on port 10000 after readiness; same-origin HTTPS UI and /api/v1/ready worked. Internal processes bind loopback. Remaining: External private-port and private database network verification remain outstanding.
- [x] **A14.011** Reproducible local configuration · p10 §6 14 checklist · **VERIFIED RUNTIME**.
- [x] **A14.012** Reproducible staging configuration · p10 §6 14 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\staging-local.txt | The staging overlays started as a separate local project with its own volumes and loopback HTTPS. Synthetic finance smoke, readiness recovery, and restore ran on this project. Hosted deployment is a separate gate.
- [x] **A14.013** Reproducible production-like configuration · p10 §6 14 checklist · **VERIFIED RUNTIME**.
- [x] **A14.014** No committed secrets · p10 §6 14 checklist · **VERIFIED ON GITHUB**.
- [x] **A14.015** Live application URL and API base URL · p11 §9 · **VERIFIED RUNTIME**. evidence/cloud-demo-20261204.md | Live application https://supplysphere-portfolio-demo.onrender.com/ and API readiness https://supplysphere-portfolio-demo.onrender.com/api/v1/ready independently observed ok=true, database=ready.
- [ ] **A14.016** Deployment notes and DNS/HTTPS evidence · p11 §9 · **PARTIAL**. evidence/cloud-demo-20261204.md | Provider, plan, hostname, HTTPS URL, exact commit and observed live readiness are recorded in cloud evidence. Remaining: Specific certificate metadata and approved production deployment DNS records are not captured.
- [x] **A14.017** Backup/restore evidence · p11 §9; 11 §8 · **VERIFIED RUNTIME**.
- [ ] **A14.018** Use clear module boundaries and readable names · p10 §6 14 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A14.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Deployment lock and release pointers live under the deploy-owned environment directory. Linux tests exercise success and failed-migration behavior with Docker stubbed. Local staging ran and restored. Fresh remote provisioning and approval-based release evidence remain outstanding.
- [ ] **A14.020** Automated main success-path test · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Deployment lock and release pointers live under the deploy-owned environment directory. Linux tests exercise success and failed-migration behavior with Docker stubbed. Local staging ran and restored. Fresh remote provisioning and approval-based release evidence remain outstanding.
- [ ] **A14.021** Automated invalid-input test · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Deployment lock and release pointers live under the deploy-owned environment directory. Linux tests exercise success and failed-migration behavior with Docker stubbed. Local staging ran and restored. Fresh remote provisioning and approval-based release evidence remain outstanding.
- [ ] **A14.022** Automated authorization or boundary test · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Deployment lock and release pointers live under the deploy-owned environment directory. Linux tests exercise success and failed-migration behavior with Docker stubbed. Local staging ran and restored. Fresh remote provisioning and approval-based release evidence remain outstanding.
- [ ] **A14.023** Automated failure-path test · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Deployment lock and release pointers live under the deploy-owned environment directory. Linux tests exercise success and failed-migration behavior with Docker stubbed. Local staging ran and restored. Fresh remote provisioning and approval-based release evidence remain outstanding.
- [ ] **A14.024** Document setup/configuration · p10 §6 14 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A14.025** Document design decisions and usage · p10 §6 14 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A14.026** Runnable demonstration from documented setup · p10 §6 14 checklist/acceptance/evidence · **VERIFIED RUNTIME**. evidence/cloud-demo-20261204.md | Deployed application successfully opened and procurement demo sign-in loaded five purchase orders and two suppliers from seeded cloud PostgreSQL.
- [ ] **A14.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**. evidence\gap-closure\postgres.txt | evidence\gap-closure\staging-local.txt | Deployment lock and release pointers live under the deploy-owned environment directory. Linux tests exercise success and failed-migration behavior with Docker stubbed. Local staging ran and restored. Fresh remote provisioning and approval-based release evidence remain outstanding.
- [x] **A14.028** Passing automated tests with captured results · p10 §6 14 checklist/acceptance/evidence · **VERIFIED ON GITHUB**. evidence/cloud-demo-20261204.md | Exact deployed commit d5ca5f9: 244 API/unit/UI, 20 Python tests, 4 browser journeys, 69 Newman assertions, scans and free cloud smoke passed.
- [ ] **A14.029** Explain design, demonstrate and make a small requested change · p10 §6 14 checklist/acceptance/evidence · **PENDING**.
- [ ] **A14.030** Meaningful source commits in designated repository · p10 §6 14 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A14.031** Assessment-specific README/documentation · p10 §6 14 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A14.032** Automated test files and captured test run or CI result · p10 §6 14 checklist/acceptance/evidence · **VERIFIED ON GITHUB**. evidence/cloud-demo-20261204.md | GitHub CI and cloud smoke capture exact deployed source revision; links in cloud evidence.
- [x] **A14.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p10 §6 14 checklist/acceptance/evidence · **VERIFIED RUNTIME**. evidence/cloud-demo-20261204.md | Actual public HTTPS frontend and readiness endpoints and deployment identifier documented.

### A15 · Manufacturing incident simulation

- [x] **A15.001** Stock mismatch · p10–11 §6 15 objective · **VERIFIED RUNTIME**. evidence/gap-closure/postgres.txt | evidence/gap-closure/upgrade-invariants.txt | The revised synthetic drill blocks a direct balance edit under supply_app and demonstrates a logged cycle count plus reconciliation.
- [x] **A15.002** Failed work order · p10–11 §6 15 objective · **VERIFIED RUNTIME**.
- [x] **A15.003** Incorrect BOM · p10–11 §6 15 objective · **VERIFIED RUNTIME**.
- [x] **A15.004** Supplier delay · p10–11 §6 15 objective · **VERIFIED RUNTIME**.
- [x] **A15.005** Duplicate receipt · p10–11 §6 15 objective · **VERIFIED RUNTIME**. evidence/gap-closure/postgres.txt | The duplicate receipt drill now exercises both same-key retry and a different key for the same delivery, while preserving the recorded quantity.
- [x] **A15.006** Production queue backlog · p10–11 §6 15 objective · **VERIFIED RUNTIME**.
- [x] **A15.007** Concurrency control where relevant · p10–11 §6 15 checklist · **VERIFIED RUNTIME**.
- [x] **A15.008** Duplicate requests/events where relevant · p10–11 §6 15 checklist · **VERIFIED LOCALLY**. evidence\gap-closure\postgres.txt | evidence\gap-closure\upgrade-invariants.txt | PostgreSQL and API suites verify different request UUIDs for one delivery yield one receipt, lot and ledger movement. Conflicting details fail and supplier duplicate events remain covered.
- [x] **A15.009** Transaction boundaries where relevant · p10–11 §6 15 checklist · **VERIFIED RUNTIME**.
- [x] **A15.010** Safe retry behavior where relevant · p10–11 §6 15 checklist · **VERIFIED RUNTIME**.
- [ ] **A15.011** README prerequisites/environment/migrations/seed/local run/test/deploy commands · p11 §9 · **SOURCE CONFIRMED**.
- [ ] **A15.012** Architecture diagram · p11 §9 · **SOURCE CONFIRMED**.
- [ ] **A15.013** Database ER diagram · p11 §9 · **SOURCE CONFIRMED**.
- [ ] **A15.014** Service/data-flow diagram · p11 §9 · **SOURCE CONFIRMED**.
- [x] **A15.015** Automated test coverage or execution report · p11 §9 · **VERIFIED ON GITHUB**.
- [ ] **A15.016** Dockerfiles and Compose included · p11 §9 · **SOURCE CONFIRMED**.
- [ ] **A15.017** Short demo recording or scheduled live demonstration · p11 §9 · **PARTIAL**.
- [ ] **A15.018** Known limitations, assumptions, mock disclosure · p11 §9; 12 §11–12 · **SOURCE CONFIRMED**.
- [ ] **A15.019** Explain architecture and browser-to-database journey; demonstrate and modify · p12 §11 · **PENDING**.
- [ ] **A15.020** Use synthetic data and sandbox services only · p12 §11; §13 · **SOURCE CONFIRMED**.
- [ ] **A15.021** Alternative stack/hosting requires evaluator approval and written explanation · p12 §13 · **PARTIAL**.
- [ ] **A15.022** Responsible licensing and cohort AI policy compliance · p12 §11 · **PARTIAL**.
- [ ] **A15.023** Use clear module boundaries and readable names · p10–11 §6 15 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A15.024** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A15.025** Automated main success-path test · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A15.026** Automated invalid-input test · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A15.027** Automated authorization or boundary test · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A15.028** Automated failure-path test · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [ ] **A15.029** Document setup/configuration · p10–11 §6 15 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [ ] **A15.030** Document design decisions and usage · p10–11 §6 15 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A15.031** Runnable demonstration from documented setup · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A15.032** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
- [x] **A15.033** Passing automated tests with captured results · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [ ] **A15.034** Explain design, demonstrate and make a small requested change · p10–11 §6 15 checklist/acceptance/evidence · **PENDING**.
- [ ] **A15.035** Meaningful source commits in designated repository · p10–11 §6 15 checklist/acceptance/evidence · **PARTIAL**.
- [ ] **A15.036** Assessment-specific README/documentation · p10–11 §6 15 checklist/acceptance/evidence · **SOURCE CONFIRMED**.
- [x] **A15.037** Automated test files and captured test run or CI result · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED ON GITHUB**.
- [x] **A15.038** Assessment-appropriate screenshots, recording, collection, logs or live URL · p10–11 §6 15 checklist/acceptance/evidence · **VERIFIED RUNTIME**.
