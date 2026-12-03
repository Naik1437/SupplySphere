# Local gap-closure evidence

These captures exercise a working tree based on `bbccf17`. They use synthetic data in two isolated Compose projects. Browser and Newman ran through the loopback Caddy gateway. PostgreSQL, Redis, BullMQ, Next.js, and both calculation services ran locally.

| Capture | Result |
|---|---|
| [Prior seed](upgrade-baseline.txt), [upgrade and startup](compose-up.txt), [invariants](upgrade-invariants.txt) | The six-migration baseline seeded synthetic data. The rebuilt image applied the seventh migration and started eight healthy services. Four legacy receipts were preserved with zero mismatches and no on-hand UPDATE privilege for the runtime role. |
| [Schema drift](schema-drift.txt) | Prisma replayed the migrations in a scratch database and detected no difference from the schema. |
| [API, unit, and UI coverage](postgres.txt) | 226 tests passed in 16 files. Coverage was 86.91% statements, 81.42% branches, 79.37% functions, and 90.26% lines for configured source paths. The release-script regression used a non-root Linux process, a non-writable parent, and stubbed Docker commands. |
| [Browser journeys](browser.txt) | Four Edge tests passed, including all eight workspaces at mobile width and procurement through dispatch. |
| [Newman](newman.txt) | 32 requests and 69 passing assertions through the loopback gateway. |
| [Static and Python checks](static-and-python.txt) | TypeScript, ESLint, seven ordered migrations, generated OpenAPI/Postman parity, and 20 pytest cases passed. Pytest emitted a Starlette dependency deprecation warning. |
| [Local staging](staging-local.txt) | A distinct project started from a fresh database under the staging overrides. The HTTPS smoke verified Caddy's local CA and authenticated as synthetic finance. Analytics outage returned 503, recovery returned 200, and the database restore produced zero mismatches. Internal outbox metrics returned successfully. |

The test stack used `supplysphere-assessment-local` and loopback port 18115. The staging stack used `supplysphere-assessment-staging`, `APP_DOMAIN=localhost`, and loopback port overrides. The Docker suite used the test overlay and a read-only mount of the working-tree test sources with `npm run test:coverage -- --configLoader runner --no-cache --no-file-parallelism --no-color --reporter=verbose --coverage.reportsDirectory=/tmp/assessment-coverage test`. Browser and Newman used `BASE_URL=http://127.0.0.1:18115`. The staging restore ran `ops/backup-restore.sh` inside its PostgreSQL container.


## Privilege, traceability, and reporting follow-up

The follow-up ran the same application in the separate `supplysphere-assessment-final` project. The API and worker used the restricted runtime connection. A second owner connection in the test overlay supplied synthetic fixtures and exercised owner-level constraints.

- [PostgreSQL suite](final-postgres.txt) shows 231 passing tests and 90.28% line coverage. It includes ACL checks, legacy release and dispatch rejection, zero-issue cancellation, two pages of 43-lot lineage, and historical analytics cutoffs.
- [Upgrade](final-upgrade.txt) applied the eighth migration to the earlier synthetic stack, backfilled 12 cancellation timestamps and found zero ledger mismatches. [Schema replay](final-schema.txt) found no drift.
- [Edge](final-browser.txt), [Newman](final-newman.txt), and [FastAPI](final-python.txt) passed four journeys, 69 assertions, and 20 tests respectively.
- [Fresh startup](final-startup.txt) and [seed](final-seed.txt) show the clean stack and demo fixture provisioning. The [existing PR checks](https://github.com/Naik1437/SupplySphere/pull/18/checks) track the published revision.

The [first hosted Verify run](https://github.com/Naik1437/SupplySphere/actions/runs/47189818512) reported one overlength Python line. The follow-up wraps the string and preserves its value. Ruff 0.17.6 and all 20 local pytest cases passed after the change.
