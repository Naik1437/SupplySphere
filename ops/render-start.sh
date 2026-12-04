#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?runtime PostgreSQL URL required}"
: "${MIGRATION_DATABASE_URL:?migration PostgreSQL URL required}"
: "${JWT_SECRET:?JWT secret required}"
: "${SERVICE_TOKEN:?private service token required}"
: "${SUPPLIER_WEBHOOK_SECRET:?supplier signing secret required}"
# An external Redis-compatible server must use TLS. Local Redis is explicitly demo-only.
if [[ -n "${REDIS_URL:-}" ]]; then
  [[ "$REDIS_URL" == rediss://* ]] || { echo 'External Redis requires a rediss:// TLS URL'; exit 1; }
  [[ "${REDIS_NAMESPACE:-}" =~ ^[a-z0-9][a-z0-9-]{2,47}$ ]] || { echo 'External Redis requires an explicit isolated REDIS_NAMESPACE'; exit 1; }
  embedded_redis=false
elif [[ "${ALLOW_EPHEMERAL_REDIS:-false}" == true ]]; then
  export REDIS_URL=redis://127.0.0.1:6379
  embedded_redis=true
else
  echo 'Configure a TLS Redis URL or explicitly enable ephemeral demo Redis'
  exit 1
fi
export PLANNING_URL=http://127.0.0.1:8116 ANALYTICS_URL=http://127.0.0.1:8117
export SECURE_COOKIES=true TRUST_PROXY_HOPS=2 ENABLE_DOCS=true BIND_HOST=127.0.0.1
export PORT="${PORT:-10000}"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=96}"
if [[ "$embedded_redis" == false ]]; then
  timeout 75s node_modules/.bin/tsx api/redis-host-check.ts
fi
# Idempotent schema deployment; application processes get only the runtime role.
DATABASE_URL="$MIGRATION_DATABASE_URL" node_modules/.bin/prisma migrate deploy
if [[ "${ALLOW_DEMO_SEED:-false}" == true ]]; then
  DATABASE_URL="$MIGRATION_DATABASE_URL" node_modules/.bin/tsx prisma/seed.ts
fi
unset MIGRATION_DATABASE_URL DEMO_PASSWORD ALLOW_DEMO_SEED ALLOW_EPHEMERAL_REDIS
pids=()
cleanup(){ trap - EXIT; for p in "${pids[@]}"; do kill "$p" 2>/dev/null || true; done; wait || true; }
trap cleanup EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
if [[ "$embedded_redis" == true ]]; then
  redis-server --bind 127.0.0.1 --port 6379 --save "" --appendonly no --maxmemory 24mb --maxmemory-policy noeviction & pids+=($!)
fi
/opt/python/bin/uvicorn services.planning:app --host 127.0.0.1 --port 8116 & pids+=($!)
/opt/python/bin/uvicorn services.analytics:app --host 127.0.0.1 --port 8117 & pids+=($!)
PORT=4115 node_modules/.bin/tsx api/start.ts & pids+=($!)
node_modules/.bin/tsx api/worker.ts & pids+=($!)
(cd /srv/web && PORT=3000 HOSTNAME=127.0.0.1 node server.js) & pids+=($!)
for uri in http://127.0.0.1:8116/health http://127.0.0.1:8117/health http://127.0.0.1:4115/api/v1/ready http://127.0.0.1:3000/; do
  ready=false
  for i in $(seq 1 90); do
    if curl -fsS --max-time 5 "$uri" >/dev/null; then ready=true; break; fi
    sleep 1
  done
  [[ "$ready" == true ]] || { echo "Local dependency failed readiness"; exit 1; }
done
for i in $(seq 1 30); do
  [[ -s /tmp/supplysphere-worker.ready ]] && break
  sleep 1
done
[[ -s /tmp/supplysphere-worker.ready ]] || { echo 'Worker failed readiness'; exit 1; }
caddy run --config ops/Caddyfile.render --adapter caddyfile & pids+=($!)
wait -n "${pids[@]}"
exit 1
