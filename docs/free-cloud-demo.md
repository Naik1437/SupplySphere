# Free cloud demonstration
The Render image `Dockerfile.render` hosts the existing Next.js UI, Express API,
two authenticated FastAPI services and BullMQ worker behind one same-origin
gateway. Only HTTPS ingress is public. Separate persistent PostgreSQL is
required; provision the migration owner and restricted runtime role with
the same privileges as `ops/init-db.sh`. Set secrets in the hosting dashboard,
never in Git. Use a synthetic seed, not actual company data.
Render's free service can sleep and restart; Redis runs privately and
ephemerally within this one instance. Pending business events remain in the
PostgreSQL outbox and are republished after startup. Redis rate-limiter state
resets on restart. This is not an always-on production environment; no paid
worker, private network, durable Redis, off-host backup or uptime claim.
The `render-demo` CI job builds and probes the same topology on an isolated
database. A passing build is not a successful cloud release. Record a live
URL and a successful hosted business workflow only after deployment.
