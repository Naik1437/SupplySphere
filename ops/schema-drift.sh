#!/usr/bin/env bash
# Fails when prisma/schema.prisma and the ordered migrations disagree (a model change without a migration, or the reverse).
# Replays every migration into a throwaway shadow database inside the Compose Postgres, then diffs it against the schema.
set -euo pipefail
shadow=supply_shadow_$$
cleanup() { docker compose exec -T db sh -c "dropdb --if-exists -U \"\$POSTGRES_USER\" $shadow" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker compose exec -T db sh -c "dropdb --if-exists -U \"\$POSTGRES_USER\" $shadow && createdb -U \"\$POSTGRES_USER\" $shadow"
docker compose run --rm --no-deps migrate sh -c "node_modules/.bin/prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url \"\${DATABASE_URL%/*}/$shadow\" --exit-code" 
echo "Schema and migrations agree."
