#!/bin/sh
set -eu
# Runs inside the SupplySphere Postgres container.
backup=$(mktemp)
restore="supply_restore_$(date +%s)_$$"
cleanup() {
  dropdb --if-exists -U "$POSTGRES_USER" "$restore"
  rm -f "$backup"
}
trap cleanup EXIT
pg_dump -U "$POSTGRES_USER" --format=custom --file="$backup" "$POSTGRES_DB"
createdb -U "$POSTGRES_USER" "$restore"
pg_restore -U "$POSTGRES_USER" --exit-on-error --dbname="$restore" "$backup"
summary='SELECT count(*) || chr(58) || COALESCE(sum("onHand"),0) || chr(58) || COALESCE(sum("reserved"),0) FROM "Lot";'
source=$(psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$summary")
target=$(psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$restore" -c "$summary")
printf 'Source lot count:on-hand:reserved = %s\nRestored lot count:on-hand:reserved = %s\n' "$source" "$target"
[ "$source" = "$target" ]
mismatches=$(psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$restore" -c 'SELECT count(*) FROM (SELECT l.id FROM "Lot" l LEFT JOIN "Ledger" m ON l.id=m."lotId" GROUP BY l.id HAVING l."onHand"<>COALESCE(SUM(m."quantityDelta"),0) OR l.reserved<>COALESCE(SUM(m."reservedDelta"),0)) s;')
printf 'Restored ledger mismatches = %s\n' "$mismatches"
[ "$mismatches" = 0 ]
