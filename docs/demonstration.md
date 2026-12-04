# Demonstration script

For the 17 demonstration rows (one per assessment, plus A15.017 and A15.019) and the evaluator-led edge case (A07.011). These rows need **the learner to explain the design and make a small requested change**, or an evaluator to take part. This script is preparation for that. The recording in `evidence/demo/` is a machine-driven tour of the interface; it is not a learner demonstration and verifies none of those rows.

## Before you start (5 minutes)

For a clean story, start from a fresh database rather than the long-lived test data in the development stack:

```powershell
docker compose down -v
node scripts/init-env.mjs
docker compose up -d --build --wait
docker compose --profile demo run --rm seed
```

Open <http://127.0.0.1:8115/>. The six accounts are `procurement`, `supplier`, `warehouse`, `planner`, `quality` and `finance` at `@demo.supplysphere.test`; the shared password is `DEMO_PASSWORD` in your local `.env`. Never show the `.env` file on screen.

To regenerate the rehearsal recording and screenshots at any time: `node scripts/demo-capture.mjs` (it refuses any address except localhost, and writes only reads and one planning calculation).

## The twelve-minute route

Say the sentence in bold, then do the step. Each step names the source file to open if asked.

1. **One request travels browser to database to ledger.** Sign in as `procurement`; create a purchase order for `AL-001`. Open `app/components/workspaces.tsx` (form and validation), `api/procurement.ts` (transaction), `prisma/schema.prisma` (tables). Mention the idempotency key header on the request.
2. **Authorization is enforced by the backend.** Sign in as `supplier`; only their own orders appear and they acknowledge one. Try the API directly with a wrong-supplier token to see the 403 (`api/auth.ts`).
3. **Stock changes only through the ledger.** As `warehouse`, receive the line into a bin. Open the stock movements table, then Reconciliation: zero mismatches. Mention that a balance edit without a ledger row is detectable but not blocked by PostgreSQL itself (a documented limit).
4. **Planning and reservations.** As `planner`, open Production planning. Calculate requirements for 24 units with need-by day 2: shortages, incoming stock and a suggested order. Then create a work order and reserve material from the Material reservations panel; show the held lots (`api/production.ts`, `api/rules.ts`).
5. **Concurrency.** Explain the all-or-none reservation under two competing orders and show the test: `test/operations.test.ts`, "reserves all-or-none under simultaneous competing orders".
6. **Release, issue with actual quantities, output with scrap.** Release the order, issue as `warehouse` with a smaller actual quantity (the difference returns to stock and is audited), receive output as `planner` with a scrap reason.
7. **Quality gate.** As `quality`, the batch is on hold; release it. As `warehouse`, dispatch it and show traceability from batch to supplier lot to receipt.
8. **Integrations.** Show a signed supplier webhook rejected with a bad signature and accepted with a good one (`api/integrations.ts`); say that the shipping provider is verified against a fault-injected stub only, until a test key exists.
9. **Executive view.** As `finance`, show the reporting window and metrics from the Python analytics service, including the truncation flag.
10. **Operations.** `docker compose ps` (eight healthy services, one loopback port), then `/api/v1/ready`. Show `docs/operations.md` and `docs/incidents.md` (six drills with request IDs).
11. **CI and governance.** Open the repository's Actions tab (Verify and CodeQL), the rulesets, and PR #17 waiting for an independent review. Say plainly that the hosted deployment is not done.

## Small requested changes to rehearse

Practise two or three, each with its test:

- Make the Material reservations panel show only draft and reserved orders by default (`app/components/workspaces.tsx`, `test/ui.workspaces.test.tsx`).
- Add a new work-order status filter value or a column (UI plus the contract in `api/contracts.ts`).
- Change the planning default for "needed in how many days" and show the unit test for the validation (`app/components/forms.ts`, `test/unit/forms.test.ts`).
- Add one backend rule (for example a maximum work-order quantity) with a 422 error code, then show it in Swagger and the contract test (`api/rules.ts`, `test/unit/rules.test.ts`, `test/workflow.test.ts`).

Run the fast checks after each change: `npx tsc --noEmit`, `npx eslint app test`, `npx vitest run test/unit test/ui.workspaces.test.tsx`.

## Evaluator-led edge case (A07.011)

Rehearse the loop with the incident drills in `docs/incidents.md`: reproduce, find the cause with the request ID and the ledger, fix, add a regression test, show it fail before and pass after. The drills are verified; the evaluator-led case itself has not happened.

## Evidence already captured locally

- `evidence/demo/tour.webm` and `evidence/demo/shots/`: automated tour of every workspace, as above.
- `evidence/screenshots/`: desktop and mobile screenshots from the Edge journeys.
- `evidence/browser-reservations.txt`: the six-role journey passing against the running stack.
