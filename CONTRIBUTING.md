# Contributing and domain governance

## Ownership
`.github/CODEOWNERS` assigns domains: inventory and ledger (`api/procurement.ts`, `api/production.ts`, `api/rules.ts`, `api/core.ts`), identity and integrations (`api/auth.ts`, `api/limits.ts`, `api/integrations.ts`), the schema (`prisma/`) and delivery (`ops/`, `.github/`, Compose files, `Dockerfile`).

## Branches and reviews
Work on a short-lived branch and open a pull request. `.github/rulesets/main.json` is the ruleset to import into GitHub: no direct pushes or force pushes to `main`, linear history, one approving review that is not the last pusher, code-owner review, resolved conversations and both CI jobs green. A change that touches inventory, reservations, the ledger or a migration needs a reviewer other than its author. The ruleset has not been applied yet because the GitHub repository does not exist; see `PROJECT_STATUS.md`.

## Migrations
Add a new directory `prisma/migrations/<yyyymmddNNNN>_<description>/migration.sql`. Never edit a merged one. `scripts/check-migrations.mjs <base>` rejects edits to existing migrations, out-of-order numbering and unreviewed drops, and `ops/schema-drift.sh` rejects a schema that no longer matches the migrations. Ledger, audit and inspection history are append-only in the database itself.

## Commits and releases
Use imperative, scoped messages that say why (`Enforce per-supplier webhook secrets`). Releases are annotated tags `vMAJOR.MINOR.PATCH` on a commit that passed `verify.yml`. `.github/rulesets/release-tags.json` makes published tags immutable. `release.yml` promotes an existing tag to staging and then, after environment approval, to production.
