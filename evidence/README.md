# Verification evidence

Implementation and test source commit `737e4f8f6201ddc19f467337fe28be788ae32443`. All listed service results are from the local SupplySphere project. The links point to actual output. Times use the workstation clock at capture.

| Check | Command | Result | Evidence | Output time |
|---|---|---|---|---|
| Static checks | `prisma validate, npm.cmd run check, npm.cmd run lint, npm.cmd test -- --no-color test/ui.test.tsx` | Schema, typecheck and lint passed. Two component tests passed. | [static-checks.txt](static-checks.txt) | 2026-12-03T17:32:22+05:30 |
| Compose build and launch | `docker compose --progress plain up -d --build --wait` | Production Next.js compiled. Eight services reached healthy. | [compose-final-start.txt](compose-final-start.txt) | 2026-12-03T17:32:50+05:30 |
| Final service state | `docker compose ps --all, docker compose logs migrate, private /internal/metrics` | All eight services healthy, three migrations, private database and Redis. | [runtime-monitoring.txt](runtime-monitoring.txt) | 2026-12-03T17:39:31+05:30 |
| PostgreSQL and worker | `docker compose -f compose.yaml -f compose.test.yaml run -T --rm --no-deps api npm test -- --configLoader runner --no-cache --no-color test/operations.test.ts test/incidents.test.ts` | 17 passed with real PostgreSQL and BullMQ. | [postgres-final.txt](postgres-final.txt) | 2026-12-03T17:33:30+05:30 |
| Planning and analytics | `docker compose exec -T planning python -m pytest -q -s -p no:cacheprovider services/test_analysis.py` | Five passed. 2,000 planning calls in 0.0050 seconds in the container. One library deprecation warning. | [python-final.txt](python-final.txt) | 2026-12-03T17:33:25+05:30 |
| End-to-end in Edge | `npm.cmd run test:browser` | Three passed, with screenshots. Six roles drove the real workflow. Loading, retry, invalid input, hold/release, stock adjustment and scanning were exercised. | [browser-ui-regression.txt](browser-ui-regression.txt) | 2026-12-03T17:43:53+05:30 |
| API collection | `node scripts/postman.mjs` | 29 requests, 56 assertions, zero failures. | [postman.txt](postman.txt) | 2026-12-03T17:36:07+05:30 |
| Worker backlog | `powershell -NoProfile -ExecutionPolicy Bypass -File ops/queue-drill.ps1` | Pending outbox event recovered with one processing audit. | [queue-incident.txt](queue-incident.txt) | 2026-12-03T17:35:47+05:30 |
| Restore and restart | `Get-Content -Raw ops/backup-restore.sh \| docker compose exec -T db sh -s; docker compose restart db redis` | 18 lots before/after and zero restored ledger mismatches. | [restore-and-restart.txt](restore-and-restart.txt) | 2026-12-03T17:36:57+05:30 |
| Operational probes | `node scripts/operational-probe.mjs ready/outage/restored with docker compose stop/up planning` | API, Swagger, expected sandbox blocker, 503 during outage, and 200 after recovery. | [operational-probes.txt](operational-probes.txt) | 2026-12-03T17:37:47+05:30 |
| Runtime dependency audit | `npm.cmd audit --omit=dev --audit-level=high --cache .npm-cache --json` | Zero findings in the final runtime dependency scan after patching. | [npm-audit-after.json](npm-audit-after.json) | 2026-12-03T17:26:37+05:30 |

Screenshots: [executive mobile](screenshots/executive-mobile.png), [planning desktop](screenshots/planning-desktop.png), [dispatch desktop](screenshots/dispatch-desktop.png). These show synthetic rows from a real Edge run.

Initial diagnostics include the reset npm build, the Vitest config permission failure, and the browser supplier form and selector failures. The final rows refer to their successful reruns.

The authenticated GitHub connector identified Naik1437 and returned HTTP 404 for Naik1437/SupplySphere. The workspace had no GitHub origin. No authorized test shipment or hosted environment was configured. The sandbox absence is also evidenced by the operational probe.
