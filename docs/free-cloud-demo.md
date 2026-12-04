# Free cloud demonstration
The Render image `Dockerfile.render` hosts the existing Next.js UI, Express API,
two authenticated FastAPI services and BullMQ worker behind one same-origin
gateway. Only HTTPS ingress is public. Separate persistent PostgreSQL is
required; provision the migration owner and restricted runtime role with
the same privileges as `ops/init-db.sh`. Set secrets in the hosting dashboard,
never in Git. Use a synthetic seed, not actual company data.
Render's free service can sleep and restart. Set a dedicated external TLS Redis-compatible URL (rediss://) to use an external service; compatibility and durability must be verified against the actual provider. For a synthetic demonstration only, explicitly set ALLOW_EPHEMERAL_REDIS=true to run an embedded Redis. Pending business events remain in the PostgreSQL outbox and are republished after startup. With embedded Redis, rate-limiter and queue state reset on restart. Migration and opt-in synthetic seeding run as the isolated migration owner; the app and worker run as the restricted runtime role. This is not an always-on production environment; no paid
worker, private network, durable Redis, off-host backup or uptime claim.
The `render-demo` CI job builds and probes the same topology on an isolated database under the 512 MiB runtime memory limit, including a synthetic login. Hosted demo is not the approval-gated production release. A passing build is not a successful cloud release. Record a live
URL and a successful hosted business workflow only after deployment.
