# SupplySphere Project 15 status

The prior local remediation is based on `deploy/zero-cost-prep` at `bbccf17`. The live demo manually deploys diagnostic commit `1bbbfe8` on `assessment/a08-shippo-sandbox-20261204` (PR #20), with auto-deploy off. The [assessment matrix](ASSESSMENT_MATRIX.md), [requirements matrix](REQUIREMENTS_MATRIX.csv), and [independent audit](PROJECT15_ASSESSOR_AUDIT.csv) record evidence for all 477 requirements.

The last estimated score before hosting was **1,288 / 1,500 (85.9%)**. No new score is assigned without reapplying the rubric. The current 477-row evidence ledger contains 262 runtime/local verified, 42 GitHub verified, 105 source-confirmed, 47 partial, 4 blocked, and 17 pending. The rubric weights assessments independently of row counts.

## Verified locally

- PostgreSQL posts ledger movements to lot balances. A seeded upgrade retained four legacy receipts with zero ledger mismatches. The runtime login cannot edit on-hand stock directly.
- Delivery notes deduplicate physical receipts across request UUIDs. Good output must be supported by issued materials for every BOM component.
- Planning reports date-specific shortages. Analytics groups historical stock by base unit. The browser and API support paged lookups and tested mobile keyboard navigation.
- The release-script regression preserved the prior current pointer when migration failed. Local staging passed HTTPS, role smoke, readiness recovery, and restore.

[Evidence and run scope](evidence/gap-closure/README.md)

- The runtime role has explicit table and column grants. The upgrade restored timestamps for 12 canceled synthetic orders and preserved ledger balance. The 43-lot test verified bounded write query counts and two pages of complete receipt lineage.
- Output, release and dispatch require accepted receipts and ledger-backed consumption. Zero-issue orders can be canceled. Historical fulfillment respects cancellation and shipment cutoffs. Downtime follows its event timestamps and shows undated legacy minutes in all-time reports.

## Remaining data and scope limits

- Fulfillment measures production-order dispatch. Customer-order fulfillment would require a distinct agreed scope. Legacy cancellations without a dated audit cannot be reconstructed.

- Historic receipts have nullable delivery references because those identities were never recorded. Review legacy batch lineage before promoting an upgraded live dataset.

## Hosted demonstration and recovery (4 December 2026)

- [Live application](https://supplysphere-portfolio-demo.onrender.com/) and [API readiness](https://supplysphere-portfolio-demo.onrender.com/api/v1/ready) verified with demo login, records, TLS and readiness. Render Free; Neon PostgreSQL; all processes except the public gateway use loopback.
- Exact deployed commit CI: six checks passed, 244 API/unit/UI tests, 20 Python tests, 4 browser journeys, 69 Newman assertions.
- Hosted Neon recovery branch: 26/26 table comparisons matched. Encrypted independent logical export restored 75 records in 25 tables with 25/25 checksums and zero ledger mismatches; passwords/sessions excluded. No scheduled backup or full production restore claimed.
- [Detailed cloud evidence and limits](evidence/cloud-demo-20261204.md). Auto deploy remains off; external TLS Aiven Valkey now replaces embedded demo Redis. This is a synthetic preview, not approved production.

## A08 live shipping provider (4 December 2026)

- Shippo test-only external tracking returned in_transit and delivered for two official synthetic IDs through the hosted warehouse UI. All three exact-commit GitHub workflows passed. A08.002, A08.015 and A08.030 are closed within their stated scopes. [Live verification](evidence/a08-shippo-live-20261204.md). No production transaction, paid plan, real provider outage drill or learner demonstration is claimed.

## A14 external Redis and monitoring (4 December 2026)

- Exact deployed commit `1bbbfe8` live; the TLS Valkey probe denies outside-namespace keys and processes a real BullMQ job; live worker and public readiness passed. Two initial authentication failures are recorded with redacted evidence; corrected the Render credential and redeployed identical commit.
- GitHub exact isolation/recovery commit `2b2d23c` passed Verify (251 API/unit/UI tests), CodeQL and hosted smoke. Uptime workflow configured on main; both actual external runs passed, including after the new live deploy.
- [Live Valkey and monitoring evidence](evidence/a14-valkey-live-20261204.md). A08.019, A14.020 and A14.022 closed within their recorded scopes. No provider-level Valkey restore, sustained availability SLA, or approval-gated production release claimed.

## External gates

- **A08** Safe injected outage/recovery verified locally; a real provider outage was not performed. EasyPost is retained but not used for the verified Shippo sandbox.
- **A10 and A11** Independent authorized code owner, approved inventory/ledger change, protected GitHub Environment approvals, and verification of the merged revision. Published commit history remains subject to evaluator judgment.
- **A11 and A14** Independent approval, formal staged production promotion, provider-level Redis durability/restore, private DB networking, hosted supplier checks, sustained availability/alerting, scheduled production backups and full off-host production restore.
- **All assessments and A07.011/A15.019** Learner demonstration and reviewer-requested change, including the evaluator-controlled scenario.
- **A15.021 and A15.022** Any applicable technology-equivalence approval and learner confirmation of cohort policy and licensing obligations.

[Main CI on b71c600](https://github.com/Naik1437/SupplySphere/actions/runs/47165834116) and [PR #18 CI on bbccf17](https://github.com/Naik1437/SupplySphere/actions/runs/47172347026) remain historical GitHub evidence. Current local results are in the [verification captures](evidence/gap-closure/README.md). The [PR #18 checks](https://github.com/Naik1437/SupplySphere/pull/18/checks) are the hosted record for the published branch.
