## What changed and why

## Risk to stock, ledger or traceability
- [ ] No change to inventory, reservation or ledger code
- [ ] Changes inventory or ledger code: a second reviewer who is not the author has read the movement logic (CODEOWNERS enforces this)

## Verification
- [ ] `npm run check && npm run lint` and the suites in `scripts/verify.ps1` pass
- [ ] New or changed behaviour has a success, invalid-input, authorization and failure test
- [ ] New migration added (never edit a merged one) and `ops/schema-drift.sh` is clean
- [ ] API contract (`api/contracts.ts`) and `docs/api` regenerated with `npx tsx scripts/make-contracts.ts`
- [ ] No secrets, real personal data or production credentials
