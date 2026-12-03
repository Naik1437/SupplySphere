# SupplySphere project status

Candidate M. Nilya Naik · Project 15 · ₹0 additional expenditure incurred

The mandated full stack runs locally at [http://127.0.0.1:8115/](http://127.0.0.1:8115/) (API [readiness](http://127.0.0.1:8115/api/v1/ready), [Swagger UI](http://127.0.0.1:8115/api/v1/docs/)). The source is public at [github.com/Naik1437/SupplySphere](https://github.com/Naik1437/SupplySphere) and passes hosted CI. Nothing has been deployed or paid for, and no independent reviewer account exists.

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

## Hosted verification (GitHub)

[evidence/hosted-ci.txt](evidence/hosted-ci.txt) records the runs. Before publication, all 14 commits were scanned for secrets and private document text ([publication-scan.txt](evidence/publication-scan.txt)); nothing was found and the private reference files were never committed.

- **Verify SupplySphere passed on commit `7d8b164`** (run 47164139222): static checks, schema drift, gitleaks, npm audit, pip-audit, Compose configuration for three environments, a Docker build of every service, 210 API, unit and UI tests (87.09% statements, 90.25% lines), 19 pytest, 3 Playwright journeys, 69 Newman assertions and Trivy on the API and web images. **CodeQL passed** for JavaScript/TypeScript and Python.
- **The first hosted runs failed, for real reasons, and were fixed.** pip-audit found 16 vulnerabilities in starlette and pytest (upgraded fastapi, uvicorn and pytest); the pinned Trivy action tag no longer existed; Trivy then found 6 Debian and 56 Node.js findings in the API image, because newman and its dependencies stayed in the runtime image and the npm CLI in the base image carried its own (fixed in the Dockerfile, both images now scan clean).
- **Governance applied after that run:** tag `v1.0.0` on `b71c600`, a protected-tag ruleset and a protected-`main` ruleset (pull request with code-owner review, linear history, no force push, two required checks, no bypass actors), read back with the API. Rejection of a direct push or tag deletion was not exercised.
- **Not exercised:** the release workflow (it needs a host, `DEPLOY_*` secrets and Environments). Dependabot opened 13 update pull requests on first push; none was merged or evaluated.

## Assessment gates

| Atomic status | Count |
|---|---:|
| Verified locally | 404 |
| Verified on GitHub | 6 |
| Partial | 33 |
| Implemented | 0 |
| Blocked | 17 |
| Pending | 17 |
| Total | 477 |

Earlier round: 355 verified, 59 partial, 4 implemented. [Assessment matrix](ASSESSMENT_MATRIX.md) and [atomic requirements](REQUIREMENTS_MATRIX.csv) hold the row-level evidence. Verified rows are not marks: 240 of the rows are the same checklist item repeated per assessment, and only an evaluator can award marks. No assessment has every required environment and demonstration row verified.

## Completion

Of the 477 atomic rows, **410 are verified (86.0%)**: 404 locally and 6 on GitHub. A further 33 (6.9%) are partial, 17 (3.6%) are blocked and 17 (3.6%) are pending. Counting each partial row as half gives 89.4%, but that is a convenience figure, not a result. 240 rows are the same checklist item repeated per assessment, and marks are awarded only by an evaluator. Everything left needs an account owner, a host, a second person or the learner.

## Deployment preparation and demonstration (no status change)

- **Hosting.** The only option found that can hold the eight-service stack at zero cost is Oracle Cloud Always Free Ampere A1 VMs. Its allowance, card requirement, region rule and idle-reclamation rule were read on Oracle's own pages and are recorded with the sources, sizing and alternatives in [docs/deployment-zero-cost.md](docs/deployment-zero-cost.md). The risk that a lightly used free VM is reclaimed is real and is not yet tested.
- **Prepared and tested locally, never run on a host:** `ops/bootstrap-host.sh` (installs Docker, creates a restricted deploy user, generates secrets on the host), `ops/deploy-ssh.sh` (the deploy key can run only the release command), `ops/backup-offbox.sh` (encrypted before upload), `.github/workflows/uptime.yml` (free monitoring that monitors nothing until `UPTIME_URLS` is set). All pass shellcheck and Linux unit tests.
- **Demonstration.** [docs/demonstration.md](docs/demonstration.md) is a twelve-minute route with rehearsal changes, and `node scripts/demo-capture.mjs` records a read-only tour of all six roles ([tour.webm](evidence/demo/tour.webm), [screenshots](evidence/demo/shots)).

## Remaining blockers (exact)

All 17 blocked and 17 pending rows need an authorization, a host or a person. Of the 33 partial rows, 14 wait on the same things, 16 are the published-history rows below, 2 are A10.001 and A10.006 and 1 is A11.011.

| Blocker | Rows | What is needed |
|---|---|---|
| **GitHub review and releases** (3 blocked rows) | A10.003, A10.004, A11.006 | An **independent second GitHub account**, added to `CODEOWNERS` and as a collaborator, to approve a pull request touching inventory and ledger code; and a host with GitHub Environments that require that reviewer for releases. No approval is claimed. The rulesets are active and have no bypass, so **every further change to `main` already needs that second reviewer**, including the pull request that carries this governance evidence. A10.001 (one owner for every path) and A10.006 (tag `v1.0.0` exists and is protected, no release has run) are partial. |
| **Published history** (16 partial rows) | A10.007; the commit row of every assessment (A01.030 to A15.035) | The history is public with 14 commits, but the first holds most of the original platform and published history is not rewritten. Whether it counts as meaningful is for the evaluator to judge. A11.011 stays partial because the CD workflow has not run. |
| **Hosted deployment** (13 blocked rows) | A14.001-010, 015, 016; A11.005 | **Your actions, in order** ([runbook](docs/deployment-zero-cost.md)): create an Oracle Cloud Always Free account (phone number and a credit card for verification; Oracle states it is not charged unless you upgrade); create two `VM.Standard.A1.Flex` VMs (1 OCPU, 3 GB each, one per environment, because both overlays publish ports 80 and 443); create two free DNS names; run `ops/bootstrap-host.sh` on each; add the `DEPLOY_*` secrets and the two Environments to GitHub; run the release workflow. Off-box backup needs a storage remote you are entitled to use for free. The overlays are validated locally and production was run here; nothing has run on a host. |
| **Shipping provider** (1 blocked row) | A08.002 | An authorized EasyPost test API key (`EZTK…`) and test tracker. A search of the shell environment, the user environment, `.env` and the repository's GitHub secrets found none, and the key is not something that can be created without the account owner. The adapter is verified only against a fault-injected stub. |
| **Demonstration** (17 pending rows) | one per assessment, A15.017, A15.019 | Learner recording or live review, and the evaluator-led edge case (A07.011). The rehearsal script ([demonstration.md](docs/demonstration.md)) and an automated tour recording (`evidence/demo/`) are ready; they are not a learner demonstration. |
| **Partial by nature** (14 rows) | A07.011, A08.030, A09.011, A11.008, A11.020, A11.021, A11.027, A14.012, A14.013, A14.026, A14.027, A14.033, A15.021, A15.022 | Staging has been configured but not started; hosted reproduction, the shipping provider, an evaluator edge case, and the evaluator's approval and AI-policy attestations. |

Known limits that are not blockers: PostgreSQL does not itself force a balance edit to carry a ledger row (documented in the stock mismatch RCA); multi-level BOMs are out of scope; reconciliation is a full scan (63 ms at 20,000 lots).
