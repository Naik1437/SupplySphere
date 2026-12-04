# Verification evidence

The [gap-closure verification](gap-closure/README.md) contains the current local runs. The table below retains earlier captures and their original source revisions.

Every file below is output captured from the local SupplySphere project on synthetic data. Runtime code and tests were captured at commit `6086a5bd4ac8`, and the seed fix and production-overlay run at `a5a455d4e783` (the only change between them is `prisma/seed.ts`). The working tree was clean at capture; each file's header names its commit and time. Times use the workstation clock (UTC+05:30). Files overwritten from the first round of evidence are in Git history.

| Check | Command | Result | Evidence |
|---|---|---|---|
| Compose boundaries | `node scripts/check-compose.mjs` | 19 checks passed: only the loopback gateway published, private data stores, hardening flags, missing secrets refused | [compose-boundaries.txt](compose-boundaries.txt) |
| Production overlay, run locally | `docker compose -p supplysphere-prodcheck -f compose.yaml -f compose.production.yaml ...` with APP_DOMAIN=localhost | HTTPS through Caddy with a local CA, HSTS, CSP, HTTP to HTTPS redirect, Swagger off, internal endpoints unrouted, 413 on 100 KB, Secure cookie, restart after a crash. Not a hosted deployment | [production-overlay-local-run.txt](production-overlay-local-run.txt) |
| Static checks | `prisma validate`, `check-migrations`, `npm run check`, `npm run lint`, `ruff check`, `compose config` for local, production and staging | All passed | [static-checks.txt](static-checks.txt) |
| Compose build and launch | `docker compose up -d --build --wait` | Eight long-running services healthy, six migrations applied | [compose-final-start.txt](compose-final-start.txt) |
| Schema drift | `bash ops/schema-drift.sh` | Schema and migrations agree (the first run found SQL-only foreign keys missing from the Prisma schema; they are now modelled) | [schema-drift.txt](schema-drift.txt) |
| API, unit, UI suites with coverage | `docker compose -f compose.yaml -f compose.test.yaml run ... npm run test:coverage test` | 209 tests in 16 files passed against real PostgreSQL, Redis and BullMQ (API, unit, React, governance, CI-definition and deploy-script tests). Coverage 87.1% statements, 80.9% branches, 80.1% functions, 90.2% lines | [postgres-final.txt](postgres-final.txt), [coverage-summary.json](coverage-summary.json) |
| Planning and analytics | `pytest` in the planning container | 19 passed | [python-final.txt](python-final.txt) |
| End-to-end in Edge | `npm run test:browser` | 3 passed against the production Next.js build with CSP, no policy violations | [browser-ui-regression.txt](browser-ui-regression.txt) |
| Planner reservations UI test | `npx vitest run test/ui.workspaces.test.tsx` | 14 passed, including reserve and return material from the planning dashboard; type-check and lint clean | [ui-reservations-test.txt](ui-reservations-test.txt) |
| End-to-end after restart | `npm run test:browser` | 3 passed on the stack rebuilt after the laptop restart, with the planner reserving from the planning dashboard | [browser-reservations.txt](browser-reservations.txt) |
| Pre-publication secret and private-document scan | `node` scan of all history (see file) | 0 leaks, 0 private paths, 0 verbatim private lines across 14 commits | [publication-scan.txt](publication-scan.txt) |
| Hosted CI on GitHub | GitHub Actions: Verify SupplySphere and CodeQL | Verify and CodeQL green on `7d8b164` after two real failures were fixed; release workflow not run; main and tag rulesets read back | [hosted-ci.txt](hosted-ci.txt) |
| ARM64 images (Oracle Ampere A1 target) | `docker buildx build --platform linux/arm64`, then run each image | API, planning and web build and run under emulation; base image manifests list arm64 | [arm64-build.txt](arm64-build.txt) |
| Demonstration rehearsal tour | `node scripts/demo-capture.mjs` | six roles and every workspace opened, one planning calculation; automated, not a learner demonstration | [demo/tour.webm](demo/tour.webm), [demo/shots](demo/shots) |
| API collection | `node scripts/postman.mjs` | 32 requests, 69 assertions, 0 failures | [postman.txt](postman.txt) |
| Query plans | `ops/query-plans.sh` with and without the list-order indexes | Inventory 7.3 to 0.19 ms, ledger 24.7 to 0.81 ms, receipts 12.2 to 0.14 ms at 20,000 rows | [query-plans.txt](query-plans.txt), [query-plans-before-list-indexes.txt](query-plans-before-list-indexes.txt) |
| Graceful shutdown | `bash ops/shutdown-drill.sh` | API and worker log `shutdown_started` and `shutdown_complete` and exit 0 | [shutdown-drill.txt](shutdown-drill.txt) |
| Worker backlog | `ops/queue-drill.ps1` | Pending event recovered with one processing audit | [queue-incident.txt](queue-incident.txt) |
| Incident rehearsals | `test/incidents.test.ts` verbose, plus worker log | Six incidents with request IDs and retry attempts; used by [docs/incidents.md](../docs/incidents.md) | [incident-rca-run.txt](incident-rca-run.txt), [worker-incident-log.txt](worker-incident-log.txt) |
| Restore and restart | `backup-restore.sh`, `docker compose restart db redis` | Lot counts and totals match, zero ledger mismatches, readiness after restart | [restore-and-restart.txt](restore-and-restart.txt) |
| Runtime state | `docker compose ps`, migration log, `/internal/metrics`, `docker inspect` | Services healthy, read-only, capabilities dropped, only the loopback gateway published | [runtime-monitoring.txt](runtime-monitoring.txt) |
| Operational probes | `scripts/operational-probe.mjs` with the planning service stopped and restarted | 200, expected sandbox blocker, 503 during outage in under the probe timeout, 200 after recovery | [operational-probes.txt](operational-probes.txt) |
| Runtime dependency audit | `npm audit --omit=dev --audit-level=high` | Zero findings | [npm-audit-after.json](npm-audit-after.json) |
| Synthetic seed | `docker compose --profile demo run --rm seed` | Seeded | [seed.txt](seed.txt) |

Screenshots: [executive mobile](screenshots/executive-mobile.png), [planning desktop](screenshots/planning-desktop.png), [dispatch desktop](screenshots/dispatch-desktop.png), regenerated by the final browser run from a real Edge session with synthetic rows.

## What this evidence does not show

- The [main CI run](https://github.com/Naik1437/SupplySphere/actions/runs/47165834116) and [PR #18 CI run](https://github.com/Naik1437/SupplySphere/actions/runs/47172347026) are prior GitHub verification. Active main and tag rulesets were read back. Independent code-owner review and hosted release evidence remain outstanding.
- The original production overlay evidence was local. The subsequent synthetic hosted demo, external TLS Valkey / ACL / worker check, two actual uptime checks and scoped Neon restore are documented in [cloud evidence](cloud-demo-20261204.md) and [Valkey evidence](a14-valkey-live-20261204.md). No approval-gated production environment or sustained uptime guarantee.
- Earlier runs did not contact EasyPost. On 4 December 2026 the alternate Shippo test-only adapter was verified against the actual external provider on the live demo: [A08 live evidence](a08-shippo-live-20261204.md). A targeted injected 503 and recovery test now passes (see Valkey evidence); real provider outage was not performed.
- The unrelated early diagnostics (`browser-tests.txt`, `docker-build*.txt`, `postgres-tests*.txt` and similar) are earlier failed attempts kept for transparency; the files above are their successful reruns.
- Learner demonstration, evaluator edge case and live review are human steps.
