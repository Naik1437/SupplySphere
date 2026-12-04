# SupplySphere Project 15 status

The current local remediation is based on `deploy/zero-cost-prep` at `bbccf17`. The [assessment matrix](ASSESSMENT_MATRIX.md), [requirements matrix](REQUIREMENTS_MATRIX.csv), and [independent audit](PROJECT15_ASSESSOR_AUDIT.csv) record evidence for all 477 requirements.

The estimated score is **1,288 / 1,500 (85.9%)**, up 20 marks from the prior round. The original 33 local closures were preserved and four more were verified. There are 50 partial, 17 blocked, and 17 pending rows. The official rubric weights assessments independently of those counts.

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

## External gates

- **A08.002, A08.015, A08.019, A08.030** Authorized EasyPost test credentials, a tracker, and redacted real sandbox evidence.
- **A10 and A11** Independent authorized code owner, approved inventory/ledger change, protected GitHub Environment approvals, and verification of the merged revision. Published commit history remains subject to evaluator judgment.
- **A11 and A14** Authorized public infrastructure, DNS and TLS, verified staging/production promotion, external monitoring, hosted supplier checks, and encrypted off-host restore.
- **All assessments and A07.011/A15.019** Learner demonstration and reviewer-requested change, including the evaluator-controlled scenario.
- **A15.021 and A15.022** Any applicable technology-equivalence approval and learner confirmation of cohort policy and licensing obligations.

[Main CI on b71c600](https://github.com/Naik1437/SupplySphere/actions/runs/47165834116) and [PR #18 CI on bbccf17](https://github.com/Naik1437/SupplySphere/actions/runs/47172347026) remain historical GitHub evidence. Current local results are in the [verification captures](evidence/gap-closure/README.md). The [PR #18 checks](https://github.com/Naik1437/SupplySphere/pull/18/checks) are the hosted record for the published branch.
