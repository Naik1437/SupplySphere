# SupplySphere project status

Candidate M. Nilya Naik · Project 15 · ₹0 additional expenditure incurred

The mandated full stack runs locally at [http://127.0.0.1:8115/](http://127.0.0.1:8115/) (API [readiness](http://127.0.0.1:8115/api/v1/ready), [Swagger UI](http://127.0.0.1:8115/api/v1/docs/)). Nothing has been pushed to GitHub, deployed or paid for.

## Verification

Runtime evidence was captured at commit `6086a5bd4ac8`; the seed exit fix and the production-overlay run are at `a5a455d4e783`. Later commits add the matrices, evidence and this file, and one UI change: the planning dashboard now has a Material reservations panel (A01.004). That change was verified by a targeted UI test and by the Edge journeys on a rebuilt stack, not by a re-run of the full 209-test suite ([ui-reservations-test.txt](evidence/ui-reservations-test.txt), [browser-reservations.txt](evidence/browser-reservations.txt)). [evidence/README.md](evidence/README.md) lists every command and output.

- **209 API, unit and UI tests passed** in 16 files against real PostgreSQL, Redis and BullMQ, with coverage of 87.1% statements, 80.9% branches, 80.1% functions and 90.2% lines ([coverage-summary.json](evidence/coverage-summary.json)). **19 pytest checks passed** in the planning container. **3 Playwright checks passed** in Edge on the production build with a strict CSP and no policy violations. **Newman ran 32 requests and passed 69 assertions.**
- Drills passed: six incident rehearsals with request IDs ([docs/incidents.md](docs/incidents.md)), queue backlog recovery, graceful shutdown of the API and worker (exit 0), backup and restore (87 lots, zero ledger mismatches), a planning outage (503 then 200) and a production overlay run locally with HTTPS from a local CA, HSTS, CSP, Swagger off, a 413 on oversize bodies, a Secure refresh cookie and automatic restart after a crash.
- Static gates passed: Prisma validate, migration order, TypeScript, lint, ruff, Compose configuration for local, production and staging, a Compose boundary check, and a schema-drift check (it found three SQL-only foreign key groups missing from the Prisma schema; they are now modelled). The runtime dependency audit reported zero findings.
- Measured query plans at 20,000 rows led to three list-order indexes: inventory 7.3 to 0.19 ms, ledger 24.7 to 0.81 ms, receipts 12.2 to 0.14 ms.

### What this round changed (from the audit)

Sign-in lockout and shared per-address bucket fixed (forwarded client address, Redis-backed counters), per-user mutation limits, append-only audit, inspection, downtime and idempotency history in the database, per-supplier webhook secrets with rotation, classified provider errors with an overall deadline, time-phased MRP with suggested orders, analytics windows with scrap, downtime reasons and truncation flag, issue with actual quantities and scrap on output, frontend forms and validation for all of it, typed OpenAPI contracts checked against live responses, unit tests for the pure rules, a lean read-only API image, staging overlay and per-environment deploy script, CI gates (migration immutability, schema drift, Python lint and audit, secret and image scans, CodeQL), governance files and RCA write-ups.

### Defects found by this verification and fixed

A hung planning service doubled the user-visible wait through the retry (now one 4 s budget). The demo seed never exited in a fresh stack (explicit exit, and the rate-limit store connects lazily, with a regression test). A scope test depended on database volume. An N+1 check was too strict about relation queries. A drill using `docker kill` was not a valid crash test, because Docker treats it as a manual stop.

## Assessment gates

| Atomic status | Count |
|---|---:|
| Verified locally | 404 |
| Partial | 14 |
| Implemented | 0 |
| Blocked | 42 |
| Pending | 17 |
| Total | 477 |

Earlier round: 355 verified, 59 partial, 4 implemented. [Assessment matrix](ASSESSMENT_MATRIX.md) and [atomic requirements](REQUIREMENTS_MATRIX.csv) hold the row-level evidence. Verified rows are not marks: 240 of the rows are the same checklist item repeated per assessment, and only an evaluator can award marks. No assessment has every required environment and demonstration row verified.

## Remaining blockers (exact)

All 42 blocked and 17 pending rows are outside local work, and all 14 partial rows wait on them. None of these can be closed without an authorization, a host or a person.

| Blocker | Rows | What is needed |
|---|---|---|
| **GitHub** (28 blocked rows, all of A10 remote controls, A11.001-006 and A11.011, one commit row per assessment) | A10.001-004, 006-008, 021; A11.001-006, 011, 024; A01-A09, A12-A15 commit rows | `Naik1437/SupplySphere` returned 404 and no origin is configured. Create the repository (user action), push, apply `.github/rulesets/main.json` and `release-tags.json`, add an independent second reviewer account, run `verify.yml` and `codeql.yml`, tag and run `release.yml`. The first hosted run is likely to surface failures that cannot be seen locally. The history before this round is four commits and the first holds the whole platform. |
| **Hosted deployment** (13 blocked rows) | A14.001-010, 015, 016; A11.005 | An authorized zero-cost host with a real DNS name, publicly trusted HTTPS, off-box backups, monitoring and the `DEPLOY_*` secrets and Environments. The production and staging overlays are validated locally and production was run here; neither has run on a host. |
| **Shipping provider** (1 blocked row) | A08.002 | An authorized EasyPost test API key and tracker. The adapter is verified only against a fault-injected stub. |
| **Demonstration** (17 pending rows) | one per assessment, A15.017, A15.019 | Learner recording or live review, and the evaluator-led edge case (A07.011). |
| **Partial by nature** (14 rows) | A07.011, A08.030, A09.011, A11.008, A11.020, A11.021, A11.027, A14.012, A14.013, A14.026, A14.027, A14.033, A15.021, A15.022 | Staging has been configured but not started; hosted reproduction, the shipping provider, an evaluator edge case, and the evaluator's approval and AI-policy attestations. |

Known limits that are not blockers: PostgreSQL does not itself force a balance edit to carry a ledger row (documented in the stock mismatch RCA); multi-level BOMs are out of scope; reconciliation is a full scan (63 ms at 20,000 lots).
