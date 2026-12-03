# SupplySphere project status

Candidate M. Nilya Naik · Project 15 · ₹0 additional expenditure incurred

The mandated full stack is implemented and running at [http://127.0.0.1:8115/](http://127.0.0.1:8115/). The [API](http://127.0.0.1:8115/api/v1/ready) and [Swagger UI](http://127.0.0.1:8115/api/v1/docs/) use the same local gateway. The original 12-page assessment was read from the complete extracted text in the private reference directory. Previous project resources were outside the changes.

## Verification

- Source commit `737e4f8f6201ddc19f467337fe28be788ae32443`. Local verification used the isolated `supplysphere` Compose project with eight healthy long running containers and three applied migrations.
- **27 automated tests passed** across PostgreSQL/Supertest/Vitest (17), pytest/HTTPX (5), React Testing Library (2), and Playwright in Edge (3). Newman executed **29 requests and passed 56 assertions**.
- Concurrent reservations against the same limited lot accepted one work order and rejected the other, with no leaked reservation. The browser exercised the six business roles from PO to receipt, planning, reserve/release, issue, output, quality and dispatch.
- Backup/restore matched 18 lots, with zero restored ledger discrepancies. The six requested incident scenarios were exercised, including queue backlog and worker recovery. An additional planning outage returned 503 and recovered to 200.
- Prisma validation, TypeScript, lint, Next.js production build, Compose startup and production overlay parsing passed. The final npm runtime dependency audit reported zero findings.
- Use [the evidence index](evidence/README.md) for exact commands and output. See [the setup guide](README.md) for seeded accounts and the local password location.

## Assessment gates

| Atomic status | Count |
|---|---:|
| Verified locally | 355 |
| Partial | 59 |
| Implemented | 4 |
| Blocked | 42 |
| Pending | 17 |
| Total | 477 |

[Assessment matrix](ASSESSMENT_MATRIX.md) and [atomic requirements](REQUIREMENTS_MATRIX.csv) distinguish verified local behavior from hosted/provider and learner evidence. The verified rows do not represent marks. No assessment has every required environment and demonstration row verified.

- **A08 provider** · No authorized EasyPost test credential and tracker. The local adapter returned the expected configuration error. The supplier API mock is intentional.
- **A10/A11 GitHub** · Naik1437 authenticated through the connector. The designated repository returned 404 and no remote is configured. Protected branches, independent inventory/ledger review, GitHub Actions, staging and approval-based promotion are unverified.
- **A14 hosting** · No authorized zero-cost full-stack host and real DNS/HTTPS endpoint were available. The production Compose overlay was validated locally. No public URL or cloud spend.
- **Demonstration** · Learner recording/live review and independent audit still pending. A local runbook and genuine screenshots are available.
