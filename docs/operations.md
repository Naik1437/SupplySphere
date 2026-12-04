# Operations and release

## Environments

| | Local | Staging | Production |
|---|---|---|---|
| Compose files | `compose.yaml` | `compose.yaml` + `compose.production.yaml` + `compose.staging.yaml` | `compose.yaml` + `compose.production.yaml` |
| Reachable at | `127.0.0.1:8115` only | HTTPS on its own host name (`APP_DOMAIN`) | HTTPS on its own host name |
| Swagger UI | on | on | off unless `ENABLE_DOCS=true` |
| Demo seed | allowed (`--profile demo`) | allowed for rehearsals | never |
| Secrets | `.env` from `scripts/init-env.mjs` | `/opt/supplysphere/staging.env` | `/opt/supplysphere/production.env` |
| Compose project | `supplysphere` | `supplysphere-staging` | `supplysphere-production` |

Staging and production share no host name, environment file, database or volume. `compose.production.yaml` adds Caddy DNS and HTTPS, secure cookies, restart policies and certificate storage; `compose.staging.yaml` only changes the two flags above. All three overlays are checked with `docker compose config` in CI and in [`evidence/static-checks.txt`](../evidence/static-checks.txt). They have not been run on a host: no hosted environment exists yet.

`ops/deploy-host.sh <sha> <staging|production>` runs on the host (installed as `/opt/supplysphere/bin/deploy`): it takes a lock, unpacks the release, validates configuration, builds before touching data, takes a `pg_dump` backup, runs migrations with the schema-owner credential, then starts the services and updates `current` and `current-sha` under the deploy-owned environment directory. A failed migration or startup leaves the previous pointers in place. A failed migration may still require a documented operator recovery using the pre-release dump. `ops/deploy-ci.sh` ships a `git archive` of the exact commit over SSH with a pinned host key and checks `/api/v1/ready` and `/` over HTTPS. `.github/workflows/release.yml` promotes an existing `vX.Y.Z` tag to staging and then to production; configure GitHub Environments so production requires an independent reviewer. The checked-in workflow does not grant or demonstrate that approval.

## Configuration

| Variable | Purpose |
|---|---|
| `TRUST_PROXY_HOPS` | Reverse proxies in front of the API (Compose sets 1 for the Caddy gateway). Wrong values break per-client rate limits: 0 behind a proxy makes everyone share one address. |
| `IP_RATE_LIMIT`, `MUTATION_RATE_LIMIT` | Per-address requests and per-user mutations per minute (1,200 and 240). |
| `ENABLE_DOCS` | Serve Swagger UI. |
| `SUPPLIER_WEBHOOK_SECRET` | Master secret for derived per-supplier webhook secrets. Rotate a supplier from the procurement screen or `POST /suppliers/:id/webhook-key/rotate`. |
| `SHUTDOWN_TIMEOUT_MS` | Hard limit for a graceful stop (20 s); Compose gives containers 30 s. |
| `SECURE_COOKIES` | Set by the production overlay. |

## Graceful shutdown

On SIGTERM the API stops accepting connections, lets requests already accepted finish, closes Redis and PostgreSQL and exits 0. The worker lets running jobs finish before releasing BullMQ and PostgreSQL. Both force exit 1 after the deadline. `test/unit/lifecycle.test.ts` proves in-flight drain and the deadline with a real HTTP server; `ops/shutdown-drill.sh` stops the live API and worker and checks the log lines and exit code 0 ([`evidence/shutdown-drill.txt`](../evidence/shutdown-drill.txt)).

## Database

PostgreSQL is private (no published port). Migrations use a separate schema-owner credential; runtime uses the DML account (select, insert, update). The ledger, audit log, inspections and downtime reject update and delete in the database itself. `scripts/check-migrations.mjs` enforces ordered, never-edited migrations; `ops/schema-drift.sh` fails when `schema.prisma` and the migrations disagree. `ops/query-plans.sh` reproduces the query-plan evidence on a throwaway copy.

Keep the host environment file outside the source checkout, use strong credentials, and never seed demo accounts on production. Provision real scoped users through a controlled administrative import. The demo profile uses the owner credential to seed the disposable dataset. The API and worker use the allowlisted runtime role. Use `compose.test.yaml` for database regressions so fixture writes have their own connection.

```powershell
Get-Content -Raw ops/backup-restore.sh | docker compose exec -T db sh -s
```

The drill restores into a separate database, compares aggregates, checks the ledger, and drops the copy. Readiness covers PostgreSQL, Redis, planning, and analytics. Authorized internal metrics include outbox status counts. It prints totals and a mismatch count only. Schedule encrypted backups to storage authorized for the deployment and test restoration; publish no backup as evidence.

## Monitoring and response

Use `docker compose ps` and `GET /api/v1/ready` for startup and database health. The protected `/internal/metrics` endpoint (service token, API network only, never routed by the gateway) exposes request counts by status; request IDs connect a response to its log line. Failed outbox events show on the finance dashboard; diagnose before requesting a retry. Reconciliation compares on-hand and reserved counts with signed ledger totals. A stock adjustment needs a reason and records the actor. No external uptime or alerting service is configured; that needs the hosting decision.

## Provider boundary

The supplier endpoint is an intentional mock. A webhook needs the supplier ID, a timestamp within five minutes, an HMAC of the timestamp and the raw body using that supplier's secret, and a unique event UUID. CSV and EDI-like supplier exchange validates all rows before the transaction.

The shipping module only reads existing EasyPost **test** trackers and checks that the provider reports test mode. It needs an authorized test key. With that key securely set as EASYPOST_TEST_API_KEY in the operator environment, run `node --import tsx scripts/verify-shipping-sandbox.ts --execute` to create a documented synthetic test tracker and fetch it back. The command prints only the tracker ID, mode and status with a timestamp. Use that ID in the warehouse shipping sandbox panel to test the authenticated application route. No real provider success is claimed until the command and app route are exercised against the authorized account. The adapter's timeout, retry, rate-limit, rejection and malformed-answer handling is verified against a fault-injected HTTP stub (`test/unit/integrations.test.ts`), which is not evidence about EasyPost itself. Production credentials and label purchases are out of scope. See [EasyPost authentication](https://docs.easypost.com/docs/authentication) and [tracker documentation](https://docs.easypost.com/docs/trackers).

**Alternative free sandbox — Shippo:** set a Shippo developer **test** key securely as `SHIPPO_TEST_API_KEY`. Run `node --import tsx scripts/verify-shipping-sandbox.ts --execute --shippo`, then check `SHIPPO_TRANSIT` and `SHIPPO_DELIVERED` in the warehouse shipping sandbox. Only official synthetic identifiers and the `shippo` synthetic carrier are allowed; the adapter rejects live credentials, non-test responses, mismatched trackers and unrecognized statuses. It only performs GET requests and never purchases a label. The test script prints redacted status records. [Shippo test mode](https://docs.goshippo.com/guides/testing) · [Tracking fixtures](https://docs.goshippo.com/tracking/tracking). Provider verification remains pending until real authorized test responses are captured.


## Release gates

`verify.yml` runs static checks, migration order, Prisma validation, dependency audits (npm and pip), a secret scan, Compose validation for every environment, the full build, schema drift, API/unit/UI suites with coverage, pytest, Playwright, Newman and image scans. `codeql.yml` analyses JavaScript/TypeScript and Python. None of these workflows has run on GitHub yet.


### External Redis-compatible service for a hosted demo

On a shared service, create a dedicated ACL user with only `supplysphere-demo:*` keys, no global key enumeration, no administrative or destructive global commands, and no unrestricted Pub/Sub. The allowlist is in `ops/redis-acl-commands.txt`. Set the private `REDIS_URL` to the user-specific TLS connection URI and `REDIS_NAMESPACE=supplysphere-demo`; disable `ALLOW_EPHEMERAL_REDIS`. Never reuse a shared administrator's password. The scoped rate limiter and BullMQ worker use the same namespace; the default local layout is unchanged. Startup checks TLS configuration, key ACL isolation, noeviction, and a randomly named synthetic queue job before proceeding. This is an isolated hosted preview, not a production SLA.
