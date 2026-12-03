#!/bin/sh
# Query-plan evidence. Runs inside the Postgres container against a throwaway COPY of the database, never the live one.
# Loads synthetic volume (20,000 orders/receipts/lots, 40,000 ledger rows, 5,000 work orders) and prints EXPLAIN ANALYZE for
# the queries behind the list and polling endpoints. With the argument "without-list-indexes" the three list-order indexes from
# migration 202612030006 are dropped in the copy first, which reproduces the plans measured before that migration existed.
set -eu
copy="supply_plans_$(date +%s)_$$"
dump=$(mktemp)
cleanup() { dropdb --if-exists -U "$POSTGRES_USER" "$copy"; rm -f "$dump"; }
trap cleanup EXIT
pg_dump -U "$POSTGRES_USER" --format=custom --file="$dump" "$POSTGRES_DB"
createdb -U "$POSTGRES_USER" "$copy"
pg_restore -U "$POSTGRES_USER" --exit-on-error --dbname="$copy" "$dump"
run() { psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$copy" "$@"; }
run -q <<'SQL'
-- Synthetic volume. Ledger rows are appended without triggers firing (inserts only).
INSERT INTO "PurchaseOrder" (id,"supplierId","warehouseId","departmentId",status,"dueAt","createdAt")
SELECT 'vol-po-'||i, 'NORTHSTAR', 'PUN-RAW', 'OPS', (ARRAY['DRAFT','APPROVED','ACKNOWLEDGED','RECEIVED'])[1+i%4],
       now()-((i%700)||' days')::interval, now()-((i%700)||' days')::interval - (i||' seconds')::interval
FROM generate_series(1,20000) i;
INSERT INTO "PurchaseLine" (id,"orderId","itemId",quantity,received,"unitCostPaise")
SELECT 'vol-pl-'||i, 'vol-po-'||i, 'AL-001', 100, 100, 12 FROM generate_series(1,20000) i;
INSERT INTO "Receipt" (id,"orderId","lineId",quantity,accepted,"receivedAt")
SELECT 'vol-rc-'||i, 'vol-po-'||i, 'vol-pl-'||i, 100, true, now()-((i%700)||' days')::interval - (i||' seconds')::interval FROM generate_series(1,20000) i;
INSERT INTO "Lot" (id,"itemId","binId","onHand",reserved,"createdAt","receiptId")
SELECT 'vol-lot-'||i, 'AL-001', 'RAW-A1', 100, 0, now()-((i%700)||' days')::interval - (i||' seconds')::interval, 'vol-rc-'||i FROM generate_series(1,20000) i;
INSERT INTO "Ledger" (id,"lotId",type,"quantityDelta","reservedDelta",ref,"actorId","createdAt")
SELECT 'vol-lg-'||i||'-'||k, 'vol-lot-'||i, CASE k WHEN 1 THEN 'RECEIPT' ELSE 'ADJUSTMENT' END, CASE k WHEN 1 THEN 100 ELSE 0 END, 0, 'vol-rc-'||i, 'volume',
       now()-((i%700)||' days')::interval - (i||' seconds')::interval + (k||' minutes')::interval
FROM generate_series(1,20000) i, generate_series(1,2) k;
INSERT INTO "WorkOrder" (id,"bomId","warehouseId","departmentId",quantity,status,"createdAt")
SELECT 'vol-wo-'||i, 'PUMP-BOM-2', 'PUN-RAW', 'OPS', 10, (ARRAY['DRAFT','RELEASED','COMPLETE'])[1+i%3], now()-((i%700)||' days')::interval - (i||' seconds')::interval FROM generate_series(1,5000) i;
INSERT INTO "Outbox" (id,kind,ref,status,"createdAt")
SELECT 'vol-ob-'||i, 'receipt-recorded', 'vol-rc-'||i, CASE WHEN i%2000=0 THEN 'PENDING' ELSE 'DONE' END, now()-(i||' minutes')::interval FROM generate_series(1,20000) i;
ANALYZE;
SQL
if [ "${1:-}" = without-list-indexes ]; then
  run -q -c 'DROP INDEX "Lot_createdAt_id_idx"; DROP INDEX "Ledger_createdAt_id_idx"; DROP INDEX "Receipt_receivedAt_id_idx"; ANALYZE;'
  echo '== list-order indexes dropped in the copy =='
fi
explain() {
  printf '
-- %s
' "$1"
  run -At -c "EXPLAIN (ANALYZE, COSTS OFF) $2" | grep -E "^ *(->  )?(Seq Scan|Index (Only )?Scan|Bitmap Heap Scan)|Sort Method|Execution Time"
}
explain 'GET /inventory (newest 40 lots in a warehouse)' "SELECT l.id FROM \"Lot\" l JOIN \"Bin\" b ON b.id=l.\"binId\" WHERE b.\"warehouseId\"='PUN-RAW' ORDER BY l.\"createdAt\" DESC, l.id DESC LIMIT 40"
explain 'GET /ledger (newest 40 movements in a warehouse)' "SELECT m.id FROM \"Ledger\" m JOIN \"Lot\" l ON l.id=m.\"lotId\" JOIN \"Bin\" b ON b.id=l.\"binId\" WHERE b.\"warehouseId\"='PUN-RAW' ORDER BY m.\"createdAt\" DESC, m.id DESC LIMIT 40"
explain 'GET /purchase-orders?status=APPROVED' "SELECT id FROM \"PurchaseOrder\" WHERE \"warehouseId\"='PUN-RAW' AND \"departmentId\"='OPS' AND status='APPROVED' ORDER BY \"createdAt\" DESC, id DESC LIMIT 12"
explain 'GET /receipts (scoped through the order)' "SELECT r.id FROM \"Receipt\" r JOIN \"PurchaseOrder\" po ON po.id=r.\"orderId\" WHERE po.\"warehouseId\"='PUN-RAW' AND po.\"departmentId\"='OPS' ORDER BY r.\"receivedAt\" DESC, r.id DESC LIMIT 12"
explain 'GET /work-orders?status=RELEASED' "SELECT id FROM \"WorkOrder\" WHERE \"warehouseId\"='PUN-RAW' AND \"departmentId\"='OPS' AND status='RELEASED' ORDER BY \"createdAt\" DESC, id DESC LIMIT 12"
explain 'Worker outbox poll (pending events)' "SELECT id FROM \"Outbox\" WHERE status IN ('PENDING','RETRY') ORDER BY \"createdAt\" ASC LIMIT 100"
explain 'Reconciliation (all lots in scope, aggregate)' "SELECT l.id FROM \"Lot\" l JOIN \"Bin\" b ON b.id=l.\"binId\" JOIN \"Warehouse\" w ON w.id=b.\"warehouseId\" LEFT JOIN \"Ledger\" m ON m.\"lotId\"=l.id WHERE w.\"plantId\"='PUNE' AND w.id=ANY(ARRAY['PUN-RAW']) GROUP BY l.id HAVING l.\"onHand\"<>COALESCE(SUM(m.\"quantityDelta\"),0) OR l.reserved<>COALESCE(SUM(m.\"reservedDelta\"),0) ORDER BY l.id LIMIT 100"
explain 'Session check on every request' "SELECT id FROM \"Session\" WHERE family='f' AND \"userId\"='u' AND used=false AND revoked=false AND expires>now()"
printf '\nRows: lots=%s ledger=%s orders=%s work orders=%s\n' "$(run -At -c 'SELECT count(*) FROM "Lot"')" "$(run -At -c 'SELECT count(*) FROM "Ledger"')" "$(run -At -c 'SELECT count(*) FROM "PurchaseOrder"')" "$(run -At -c 'SELECT count(*) FROM "WorkOrder"')"
