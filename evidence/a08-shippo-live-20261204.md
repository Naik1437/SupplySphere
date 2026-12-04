# A08 — live external shipping sandbox evidence (4 December 2026)

## Scope and observed deployment
- Render service: [SupplySphere hosted synthetic demo](https://supplysphere-portfolio-demo.onrender.com/), Free plan.
- [Exact live deployment](https://dashboard.render.com/web/srv-dc94oelg1s2s73ac4vig/deploys/dep-dc95opflk1mc73dt3e0g): commit `be96635ea446efff32417ac2884089cbe03ca014`, manually selected by full SHA; Render showed Live and Last successfully deployed commit. Auto-Deploy was disabled by the exact-commit deployment; no main-branch change, paid upgrade, real label or shipment.
- Authorized Shippo test key created via the Shippo developer portal, stored as `SHIPPO_TEST_API_KEY` in the Render environment only. No key value was recorded or committed.
- [A08 implementation PR #20](https://github.com/Naik1437/SupplySphere/pull/20) remains separate from main. Exact-commit [Verify](https://github.com/Naik1437/SupplySphere/actions/runs/47279254343), [CodeQL](https://github.com/Naik1437/SupplySphere/actions/runs/47279254305), and [hosted smoke](https://github.com/Naik1437/SupplySphere/actions/runs/47279254382) completed successfully.

## Live verification
Signed in as the synthetic WAREHOUSE operator, navigated to Dispatch → Shipping sandbox and submitted the two documented synthetic tracking IDs. The connected application displayed the following actual normalized responses, transcribed from its rendered Response panel (not stubbed output):

Request: Shippo synthetic tracker `SHIPPO_TRANSIT`
```json
{"id":"SHIPPO_TRANSIT","status":"in_transit","mode":"test"}
```

Request: Shippo synthetic tracker `SHIPPO_DELIVERED`
```json
{"id":"SHIPPO_DELIVERED","status":"delivered","mode":"test"}
```

The server's `fetchShippoTestTracker` at the deployed commit calls the fixed external Shippo HTTPS tracking endpoint with the test credential, rejects non-allowlisted IDs and non-test responses, and validates the provider's carrier, tracking number and expected status before producing these normalized results. It has no mock fallback for those IDs. The observed results therefore establish authenticated external sandbox calls and backend-derived behavior. The provider's raw response and credentials are deliberately not captured. The existing EasyPost adapter is retained but was not contacted.

## Evidence dispositions
- A08.002: VERIFIED RUNTIME — authorized external test-mode responses for two official synthetic IDs.
- A08.015: VERIFIED LOCALLY — local tests reject missing/live keys and unauthorized roles; shared provider tests map 401/403 without retry; both live test-mode requests authenticated successfully.
- A08.030: VERIFIED RUNTIME — the live UI displayed server-validated external responses, completing the previously outstanding provider scope alongside prior scanner/exchange evidence.
- A08.019: VERIFIED LOCALLY — the subsequent explicit test injects persistent 503, verifies bounded retry/redacted 502 and then recovery on a fresh lookup. See [follow-up evidence](a14-valkey-live-20261204.md). A real provider outage was not performed.
- A08.032, the learner demonstration/requested change, remains pending. No independent review, release approval, always-on uptime, or production deployment is claimed.

Reproduce: log in to the live synthetic demo as warehouse; open Dispatch; enter `SHIPPO_TRANSIT` or `SHIPPO_DELIVERED`; select Check test tracker. A free Render instance may sleep after inactivity. Never use live credentials or actual customer tracking numbers.
