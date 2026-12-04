# A08 shipping provider alternative — 4 December 2026

Scope: test-only Shippo adapter prepared against the authorized deployment branch revision 7547bfb3d33c0d7ba6077ed8e0b107f74bd95f8e. Existing EasyPost support is preserved.
- Shippo's developer docs describe a test-only token and synthetic tracking fixtures (https://docs.goshippo.com/guides/testing and https://docs.goshippo.com/tracking/tracking). Only allowlisted synthetic numbers at the Shippo carrier are accepted. GET only; no real shipments, labels or tracking numbers.
- Targeted integration tests: 38 passed, including four new Shippo tests (test key enforcement, allowlisted inputs/RBAC, response integrity and test-mode validation).
- Unit/UI suite: 13 files, 183 tests passed. TypeScript and focused ESLint passed.
- These tests used fault-injected HTTP fixtures, not a live external service. New account access is still required; no authorized test credential or actual provider response has been captured. No payment method added. A08.002 remains BLOCKED; no additional marks claimed.
- Next: use an authorized Shippo test API token, securely configure it as SHIPPO_TEST_API_KEY, run the operator verifier with --execute --shippo and verify the warehouse UI against the live sandbox. Do not log the credential or use a live token.
