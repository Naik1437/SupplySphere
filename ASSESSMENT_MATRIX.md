# SupplySphere assessment matrix

Source: Project 15 v1.0. The complete 12-page text under the private reference directory was read in original page order. The independent atomic tracking total remains 477. Scores use the official 30/25/15/15/15 rubric, and only the evaluator can award marks.

Implementation source for the evidence: `6086a5bd4ac8` (runtime code) and `a5a455d4e783` (seed exit and production-overlay run); see [evidence/README.md](evidence/README.md). Local results: 404/477 atomic rows verified locally; GitHub-hosted results are in [evidence/hosted-ci.txt](evidence/hosted-ci.txt). 33 partial, 6 verified on GitHub, 0 implemented, 17 blocked and 17 pending. No assessment is fully verified across all required environments.

| ID | Assessment | Pages | Verified locally | Verified on GitHub | Other rows | GitHub CI | Hosted/provider | Local evidence and gap |
|---|---|---|---:|---:|---:|---|---|---|
| A01 | Manufacturing frontend | 3–4 | 31 | 0 | 2 | Green | — | Role dashboards with material reservations on the planning page, actual-quantity issue, scrap, need-by planning, reporting window and key rotation; component, workflow and Edge tests. [browser-ui-regression.txt](evidence/browser-ui-regression.txt), [postgres-final.txt](evidence/postgres-final.txt), [ui-reservations-test.txt](evidence/ui-reservations-test.txt), [browser-reservations.txt](evidence/browser-reservations.txt) |
| A02 | Manufacturing backend APIs | 4 | 33 | 0 | 2 | Green | — | REST workflow, pagination, per-user limits and typed errors. [postgres-final.txt](evidence/postgres-final.txt), [postman.txt](evidence/postman.txt) |
| A03 | Supply chain database | 4–5 | 36 | 0 | 2 | Green | — | Constraints, append-only history, locking, reconciliation, measured query plans, no N+1. [postgres-final.txt](evidence/postgres-final.txt), [query-plans.txt](evidence/query-plans.txt), [schema-drift.txt](evidence/schema-drift.txt) |
| A04 | Industrial authorization | 5 | 29 | 0 | 2 | Green | — | Roles, scopes, lockout, rate limits, rotation and replay revocation, per-supplier webhook secrets. [postgres-final.txt](evidence/postgres-final.txt) |
| A05 | Python MRP and planning | 5–6 | 25 | 0 | 2 | Green | — | Time-phased MRP, suggested orders, reorder, trend forecast, capacity, benchmarks. [python-final.txt](evidence/python-final.txt), [postgres-final.txt](evidence/postgres-final.txt) |
| A06 | FastAPI operations analytics | 6 | 24 | 0 | 2 | Green | — | Five metrics with windows, truncation flag, scrap and downtime reasons, numeric fixtures and a benchmark. [python-final.txt](evidence/python-final.txt), [postgres-final.txt](evidence/postgres-final.txt) |
| A07 | Production workflow engine | 6–7 | 28 | 0 | 3 | Green | — | Concurrent reservation, issue with variance, scrap, quality gates and lineage. [postgres-final.txt](evidence/postgres-final.txt), [browser-ui-regression.txt](evidence/browser-ui-regression.txt) |
| A08 | Supply chain integrations | 7 | 32 | 0 | 4 | Green | Blocked | Local supplier mock, signed webhooks, CSV/EDI, scanner, fault-injected provider handling. EasyPost sandbox blocked. [postgres-final.txt](evidence/postgres-final.txt), [operational-probes.txt](evidence/operational-probes.txt) |
| A09 | Docker manufacturing stack | 7–8 | 36 | 0 | 3 | Green | — | Eight containers, read-only and capability-dropped, graceful shutdown, production overlay run locally. [runtime-monitoring.txt](evidence/runtime-monitoring.txt), [shutdown-drill.txt](evidence/shutdown-drill.txt), [production-overlay-local-run.txt](evidence/production-overlay-local-run.txt) |
| A10 | Git domain governance | 8 | 15 | 2 | 7 | Green; main and tags protected, no independent review | — | Ownership, rulesets, migration discipline and contributing rules, tested locally. Hosted: the repository is public and the secret scan is clean; the main and release-tag rulesets are applied and read back, and independent review is blocked. [postgres-final.txt](evidence/postgres-final.txt), [schema-drift.txt](evidence/schema-drift.txt) |
| A11 | Manufacturing CI/CD | 8–9 | 14 | 4 | 9 | CI green, CD not run | Blocked | Workflows, deploy scripts and release gates tested as definitions. Hosted CI is green (tests, schema, security scans, image builds, CodeQL); no CD run, staging deployment or approval gate. [postgres-final.txt](evidence/postgres-final.txt), [static-checks.txt](evidence/static-checks.txt), [hosted-ci.txt](evidence/hosted-ci.txt) |
| A12 | Inventory and production testing | 9 | 31 | 0 | 2 | Green | — | PostgreSQL, Supertest, Playwright, unit and calculation suites with coverage 87% statements, 90% lines. [postgres-final.txt](evidence/postgres-final.txt), [coverage-summary.json](evidence/coverage-summary.json) |
| A13 | Manufacturing API documentation | 9 | 24 | 0 | 2 | Green | — | Typed OpenAPI from live contracts, contract tests and an executable Postman workflow. [postman.txt](evidence/postman.txt), [postgres-final.txt](evidence/postgres-final.txt) |
| A14 | Manufacturing deployment | 10 | 14 | 0 | 19 | Green | Blocked | Private services, backup and restore, production overlay locally with HTTPS via a local CA. No host, public DNS or certificate. [restore-and-restart.txt](evidence/restore-and-restart.txt), [production-overlay-local-run.txt](evidence/production-overlay-local-run.txt) |
| A15 | Manufacturing incident simulation | 10–11 | 32 | 0 | 6 | Green | — | Six drills with request IDs, root causes and recovery, queue and worker failure paths. [incident-rca-run.txt](evidence/incident-rca-run.txt), [queue-incident.txt](evidence/queue-incident.txt), [docs/incidents.md](docs/incidents.md) |

## Atomic tracking

The CSV includes the same row statuses, expected verification method, evidence, and blockers. A checked item refers to the stated local criterion only.

### A01 · Manufacturing frontend

- [x] **A01.001** Procurement dashboard with supplier and PO creation/approval actions · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.002** Supplier dashboard with own orders and acknowledgment · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.003** Warehouse dashboard with receiving, bins, ledger and material issue · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.004** Production planning dashboard with MRP, reservations and capacity · p3–4 §6 01 objective · LOCAL · **VERIFIED LOCALLY**. The planning page shows MRP, suggested orders and capacity, and a Material reservations panel that lists each draft, reserved and released work order with its required material and held lots. The planner reserves material or cancels a reserved order to return it (evidence/ui-reservations-test.txt, evidence/browser-reservations.txt).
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
- [x] **A01.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.020** Automated main success-path test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.021** Automated invalid-input test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.022** Automated authorization or boundary test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.023** Automated failure-path test · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.024** Document setup/configuration · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.025** Document design decisions and usage · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.026** Runnable demonstration from documented setup · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A01.028** Passing automated tests with captured results · p3–4 §6 01 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A01.029** Explain design, demonstrate and make a small requested change · p3–4 §6 01 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A01.030** Meaningful source commits in designated repository · p3–4 §6 01 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [x] **A02.019** Least privilege and sensitive record log redaction · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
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
- [ ] **A02.031** Explain design, demonstrate and make a small requested change · p4 §6 02 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A02.032** Meaningful source commits in designated repository · p4 §6 02 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [x] **A03.019** Indexes based on query patterns · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.020** Avoid N+1 queries · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A03.021** Evidence for significant performance claims · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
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
- [ ] **A03.034** Explain design, demonstrate and make a small requested change · p4–5 §6 03 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A03.035** Meaningful source commits in designated repository · p4–5 §6 03 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [ ] **A04.027** Explain design, demonstrate and make a small requested change · p5 §6 04 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A04.028** Meaningful source commits in designated repository · p5 §6 04 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [ ] **A05.023** Explain design, demonstrate and make a small requested change · p5–6 §6 05 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A05.024** Meaningful source commits in designated repository · p5–6 §6 05 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [ ] **A06.022** Explain design, demonstrate and make a small requested change · p6 §6 06 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A06.023** Meaningful source commits in designated repository · p6 §6 06 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [ ] **A07.011** Capstone: controlled evaluator edge case · p6–7 §6 07 objective; p11 §7 · LOCAL · **PARTIAL**. Controlled races (reservations, issue, cancel), incident drills and a reproduce-fix-regress rehearsal passed. The evaluator-led edge case has not happened.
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
- [ ] **A07.027** Explain design, demonstrate and make a small requested change · p6–7 §6 07 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A07.028** Meaningful source commits in designated repository · p6–7 §6 07 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [x] **A08.013** Integration timeouts · p2 §3; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.014** Integration retries · p2 §3; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.015** Integration authentication · p2 §3 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.016** Webhook verification · p2 §3 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.017** Idempotency · p2 §3; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.018** Duplicate events · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A08.019** Dependency outage handling · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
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
- [ ] **A08.030** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p7 §6 08 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Import validation, signed webhooks, scanning and exchange are enforced and tested by the backend. The shipping provider behaviour is unverified until an authorized EasyPost test key and tracker exist.
- [x] **A08.031** Passing automated tests with captured results · p7 §6 08 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A08.032** Explain design, demonstrate and make a small requested change · p7 §6 08 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A08.033** Meaningful source commits in designated repository · p7 §6 08 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [ ] **A09.011** Reproducible staging configuration · p7–8 §6 09 checklist · LOCAL · **PARTIAL**. compose.staging.yaml exists and is validated by docker compose config and scripts/check-compose.mjs. It has not been started; only the production overlay it builds on was run locally.
- [x] **A09.012** Reproducible production-like configuration · p7–8 §6 09 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.013** No committed secrets · p7–8 §6 09 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.014** Redis and BullMQ or suitable Python job mechanism · p2–3 §4 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.015** Retry-safe idempotent background jobs · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.016** Failed job tracking and controlled recovery · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.017** Health/readiness endpoints · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.018** Structured logs · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.019** Basic actionable metrics and errors · p3 §5; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.020** Graceful shutdown · p3 §5 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.021** Process restart recovery · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.022** Safe .env.example only; no secrets committed · p3 §5; 12 §11–12 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.023** Typed contracts, lint/format and documented configuration · p11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.024** Use clear module boundaries and readable names · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.025** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.026** Automated main success-path test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.027** Automated invalid-input test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.028** Automated authorization or boundary test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.029** Automated failure-path test · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.030** Document setup/configuration · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.031** Document design decisions and usage · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.032** Runnable demonstration from documented setup · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.033** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.034** Passing automated tests with captured results · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A09.035** Explain design, demonstrate and make a small requested change · p7–8 §6 09 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A09.036** Meaningful source commits in designated repository · p7–8 §6 09 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A09.037** Assessment-specific README/documentation · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.038** Automated test files and captured test run or CI result · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A09.039** Assessment-appropriate screenshots, recording, collection, logs or live URL · p7–8 §6 09 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A10 · Git domain governance

- [ ] **A10.001** Domain ownership · p8 §6 10 objective · GITHUB · **PARTIAL**. CODEOWNERS maps every domain and the active ruleset requires code-owner review. One account owns every path and no second owner exists, so ownership is not independent.
- [x] **A10.002** Protected branches · p8 §6 10 objective · GITHUB · **VERIFIED ON GITHUB**. The ruleset "Protect main" (id 28679894) is active with no bypass actors: no deletion, no force push, linear history, a pull request with one approving code-owner review, last-push approval, conversation resolution and the two CI checks required. Read back with the GitHub API (evidence/hosted-ci.txt). A rejected direct push was not exercised.
- [ ] **A10.003** Reviewed inventory changes · p8 §6 10 objective · GITHUB · **BLOCKED**. Needs a pull request approved by an independent reviewer account. None exists, and no approval is claimed.
- [ ] **A10.004** Reviewed ledger changes · p8 §6 10 objective · GITHUB · **BLOCKED**. Needs a pull request approved by an independent reviewer account. None exists, and no approval is claimed.
- [x] **A10.005** Migration sequencing · p8 §6 10 objective · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A10.006** Release tags · p8 §6 10 objective · GITHUB · **PARTIAL**. Tag v1.0.0 exists and the active tag ruleset (id 28679891) forbids deletion, moves and updates. No release workflow has run, and the protection was not exercised by a rejected deletion.
- [ ] **A10.007** Git and GitHub source with meaningful history · p3 §4; 11 §9; 12 §12 · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A10.008** No secrets or original company confidential files on public repo · p12 §11–13; directive §5 · GITHUB · **VERIFIED ON GITHUB**. All 14 commits were searched before publication: no .env values, credential patterns, private paths or verbatim private document text (evidence/publication-scan.txt). gitleaks found no leaks over the full history on GitHub (evidence/hosted-ci.txt). The repository is public.
- [x] **A10.009** Use clear module boundaries and readable names · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.010** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.011** Automated main success-path test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.012** Automated invalid-input test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.013** Automated authorization or boundary test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.014** Automated failure-path test · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.015** Document setup/configuration · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.016** Document design decisions and usage · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.017** Runnable demonstration from documented setup · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.018** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.019** Passing automated tests with captured results · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A10.020** Explain design, demonstrate and make a small requested change · p8 §6 10 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A10.021** Meaningful source commits in designated repository · p8 §6 10 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A10.022** Assessment-specific README/documentation · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.023** Automated test files and captured test run or CI result · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A10.024** Assessment-appropriate screenshots, recording, collection, logs or live URL · p8 §6 10 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A11 · Manufacturing CI/CD

- [x] **A11.001** Automated tests in GitHub Actions · p8–9 §6 11 objective · GITHUB · **VERIFIED ON GITHUB**. The hosted run 47164139222 on 7d8b164 ran 210 API, unit and UI tests against PostgreSQL, Redis and BullMQ, 19 pytest checks, 3 Playwright journeys and 69 Newman assertions on GitHub-hosted runners (evidence/hosted-ci.txt).
- [x] **A11.002** Schema checks · p8–9 §6 11 objective · GITHUB · **VERIFIED ON GITHUB**. The hosted run 47164139222 on 7d8b164 passed Prisma validate, migration order and immutability, and the schema-drift check against migrations (evidence/hosted-ci.txt).
- [x] **A11.003** Security scans · p8–9 §6 11 objective · GITHUB · **VERIFIED ON GITHUB**. The hosted run 47164139222 on 7d8b164 passed gitleaks, npm audit, pip-audit, Trivy on the API and web images and CodeQL for JavaScript/TypeScript and Python. Two earlier runs failed on real findings, fixed in 738a3d7 and 7d8b164 (evidence/hosted-ci.txt).
- [x] **A11.004** Docker builds · p8–9 §6 11 objective · GITHUB · **VERIFIED ON GITHUB**. The hosted run 47164139222 on 7d8b164 built and started every service image with Docker Compose and scanned the API and web images (evidence/hosted-ci.txt).
- [ ] **A11.005** Staging deployment · p8–9 §6 11 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A11.006** Approval-based releases · p8–9 §6 11 objective · GITHUB · **BLOCKED**. Needs a deployment host and GitHub Environments with an independent required reviewer. Neither exists.
- [x] **A11.007** Reproducible local configuration · p8–9 §6 11 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.008** Reproducible staging configuration · p8–9 §6 11 checklist · LOCAL · **PARTIAL**. The staging overlay and deploy path are defined and checked locally; no staging environment has been deployed.
- [x] **A11.009** Reproducible production-like configuration · p8–9 §6 11 checklist · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.010** No committed secrets · p8–9 §6 11 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.011** GitHub Actions workflow files and CI/CD run evidence · p11 §9 · GITHUB · **PARTIAL**. Workflow files exist and their CI runs are recorded. The CD workflow release.yml has not run: it needs a deployment host, DEPLOY_* secrets and staging and production Environments.
- [x] **A11.012** Use clear module boundaries and readable names · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.013** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.014** Automated main success-path test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.015** Automated invalid-input test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.016** Automated authorization or boundary test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.017** Automated failure-path test · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.018** Document setup/configuration · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.019** Document design decisions and usage · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.020** Runnable demonstration from documented setup · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Workflow definitions and deploy scripts are tested locally; no GitHub Actions run, staging deployment or approval gate has been exercised.
- [ ] **A11.021** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Workflow definitions and deploy scripts are tested locally; no GitHub Actions run, staging deployment or approval gate has been exercised.
- [x] **A11.022** Passing automated tests with captured results · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.023** Explain design, demonstrate and make a small requested change · p8–9 §6 11 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A11.024** Meaningful source commits in designated repository · p8–9 §6 11 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A11.025** Assessment-specific README/documentation · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A11.026** Automated test files and captured test run or CI result · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A11.027** Assessment-appropriate screenshots, recording, collection, logs or live URL · p8–9 §6 11 checklist/acceptance/evidence · LOCAL · **PARTIAL**. Workflow definitions and deploy scripts are tested locally; no GitHub Actions run, staging deployment or approval gate has been exercised.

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
- [ ] **A12.029** Explain design, demonstrate and make a small requested change · p9 §6 12 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A12.030** Meaningful source commits in designated repository · p9 §6 12 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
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
- [x] **A13.012** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.013** Automated main success-path test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.014** Automated invalid-input test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.015** Automated authorization or boundary test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.016** Automated failure-path test · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.017** Document setup/configuration · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.018** Document design decisions and usage · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.019** Runnable demonstration from documented setup · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.020** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.021** Passing automated tests with captured results · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A13.022** Explain design, demonstrate and make a small requested change · p9 §6 13 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A13.023** Meaningful source commits in designated repository · p9 §6 13 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A13.024** Assessment-specific README/documentation · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.025** Automated test files and captured test run or CI result · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A13.026** Assessment-appropriate screenshots, recording, collection, logs or live URL · p9 §6 13 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.

### A14 · Manufacturing deployment

- [ ] **A14.001** Deploy to cloud VM or managed hosting · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.002** Private database access · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.003** Backup · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.004** Restore · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.005** Monitoring · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.006** Secure supplier integrations · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.007** Controlled migrations · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.008** DNS · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.009** HTTPS · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.010** Reverse proxy · p10 §6 14 objective · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [x] **A14.011** Reproducible local configuration · p10 §6 14 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.012** Reproducible staging configuration · p10 §6 14 checklist · LOCAL · **PARTIAL**. Staging and production-like overlays are defined, validated and (production) run locally with a local CA. Hosted reproduction is not possible without a host.
- [ ] **A14.013** Reproducible production-like configuration · p10 §6 14 checklist · LOCAL · **PARTIAL**. Staging and production-like overlays are defined, validated and (production) run locally with a local CA. Hosted reproduction is not possible without a host.
- [x] **A14.014** No committed secrets · p10 §6 14 checklist · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.015** Live application URL and API base URL · p11 §9 · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [ ] **A14.016** Deployment notes and DNS/HTTPS evidence · p11 §9 · HOSTED · **BLOCKED**. No host exists. Prepared and tested locally, not run on a host: Oracle Always Free plan, host bootstrap, restricted deploy key, off-box backup and uptime workflow (docs/deployment-zero-cost.md). Needs the account owner to create the account, two VMs and DNS names, then a release run; evidence listed is local.
- [x] **A14.017** Backup/restore evidence · p11 §9; 11 §8 · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.018** Use clear module boundaries and readable names · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.019** Validate inputs and handle expected failures; no stack traces/credentials/sensitive data to end user · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.020** Automated main success-path test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.021** Automated invalid-input test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.022** Automated authorization or boundary test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.023** Automated failure-path test · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.024** Document setup/configuration · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.025** Document design decisions and usage · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.026** Runnable demonstration from documented setup · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. The deployment is demonstrated only on this machine. Hosted private database access, restore on the host, monitoring and HTTPS with a public certificate remain unverified.
- [ ] **A14.027** Expected business behavior enforced by service/backend, not simulated in UI (where applicable) · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. The deployment is demonstrated only on this machine. Hosted private database access, restore on the host, monitoring and HTTPS with a public certificate remain unverified.
- [x] **A14.028** Passing automated tests with captured results · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.029** Explain design, demonstrate and make a small requested change · p10 §6 14 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A14.030** Meaningful source commits in designated repository · p10 §6 14 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A14.031** Assessment-specific README/documentation · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A14.032** Automated test files and captured test run or CI result · p10 §6 14 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A14.033** Assessment-appropriate screenshots, recording, collection, logs or live URL · p10 §6 14 checklist/acceptance/evidence · LOCAL · **PARTIAL**. The deployment is demonstrated only on this machine. Hosted private database access, restore on the host, monitoring and HTTPS with a public certificate remain unverified.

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
- [ ] **A15.017** Short demo recording or scheduled live demonstration · p11 §9 · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [x] **A15.018** Known limitations, assumptions, mock disclosure · p11 §9; 12 §11–12 · LOCAL · **VERIFIED LOCALLY**.
- [ ] **A15.019** Explain architecture and browser-to-database journey; demonstrate and modify · p12 §11 · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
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
- [ ] **A15.034** Explain design, demonstrate and make a small requested change · p10–11 §6 15 checklist/acceptance/evidence · DEMONSTRATION · **PENDING**. Learner demonstration or evaluator participation still required. A rehearsal script (docs/demonstration.md) and an automated tour recording (evidence/demo/) are prepared; neither is a learner demonstration.
- [ ] **A15.035** Meaningful source commits in designated repository · p10–11 §6 15 checklist/acceptance/evidence · GITHUB · **PARTIAL**. Published to https://github.com/Naik1437/SupplySphere with 14 commits that have descriptive messages. The first commit holds most of the original platform, so history granularity is limited, and published history is not rewritten. Whether this is meaningful is for the evaluator to judge.
- [x] **A15.036** Assessment-specific README/documentation · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.037** Automated test files and captured test run or CI result · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
- [x] **A15.038** Assessment-appropriate screenshots, recording, collection, logs or live URL · p10–11 §6 15 checklist/acceptance/evidence · LOCAL · **VERIFIED LOCALLY**.
