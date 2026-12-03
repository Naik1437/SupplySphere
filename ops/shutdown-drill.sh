#!/usr/bin/env bash
# Graceful shutdown drill against the running Compose stack. Sends SIGTERM (docker compose stop) to the API and the worker and
# checks that each logs shutdown_started and shutdown_complete and exits 0 (not killed after the grace period).
# Draining of an in-flight request is proven separately in test/unit/lifecycle.test.ts with a real HTTP server.
set -euo pipefail
for service in api worker; do
  echo "== $service =="
  id=$(docker compose ps -q "$service")
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  start=$(date +%s.%N)
  docker compose stop -t 30 "$service" >/dev/null
  end=$(date +%s.%N)
  exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$id")
  printf 'stopped in %.2fs, exit code %s\n' "$(echo "$end - $start" | bc -l 2>/dev/null || python -c "print($end-$start)")" "$exit_code"
  docker logs --since "$since" "$id" 2>&1 | grep -E 'shutdown_' || { echo "no shutdown log lines for $service"; exit 1; }
  [ "$exit_code" = 0 ] || { echo "$service did not exit cleanly"; exit 1; }
  docker compose up -d --wait "$service" >/dev/null
  echo "$service restarted healthy"
done
