BEGIN;

ALTER TABLE "WorkOrder" ADD COLUMN "canceledAt" TIMESTAMP(3);
-- Old cancellations with a recorded event have a reliable historical cutoff.
UPDATE "WorkOrder" w SET "canceledAt" = (
  SELECT MAX(a."createdAt") FROM "Audit" a WHERE a.target = w.id AND a.action = 'CANCELED'
)
WHERE w.status = 'CANCELED';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supply_app') THEN
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE SELECT, INSERT, UPDATE ON TABLES FROM supply_app;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM supply_app;
    GRANT SELECT ON "Plant", "Department", "Warehouse", "Bin", "Supplier", "User", "Session",
      "Item", "UnitConversion", "PurchaseOrder", "PurchaseLine", "Receipt", "Lot", "Ledger",
      "BomVersion", "BomLine", "WorkOrder", "Reservation", "Batch", "Inspection", "Shipment",
      "Audit", "Operation", "Outbox", "Downtime" TO supply_app;
    GRANT INSERT ON "Session", "Supplier", "PurchaseOrder", "PurchaseLine", "Receipt", "Lot", "Ledger",
      "BomVersion", "BomLine", "WorkOrder", "Reservation", "Batch", "Inspection", "Shipment",
      "Audit", "Operation", "Outbox", "Downtime" TO supply_app;
    GRANT UPDATE (used, revoked) ON "Session" TO supply_app;
    GRANT UPDATE (name, "leadDays", "webhookKeyVersion") ON "Supplier" TO supply_app;
    GRANT UPDATE (status) ON "PurchaseOrder" TO supply_app;
    GRANT UPDATE (received) ON "PurchaseLine" TO supply_app;
    GRANT UPDATE (status, "canceledAt", "downtimeMin") ON "WorkOrder" TO supply_app;
    GRANT UPDATE (status, consumed) ON "Reservation" TO supply_app;
    GRANT UPDATE (status) ON "Batch" TO supply_app;
    GRANT UPDATE (result) ON "Operation" TO supply_app;
    GRANT UPDATE (status, "processedAt") ON "Outbox" TO supply_app;
    -- Row locking requires one writable column. The lot identity trigger rejects changes to it.
    GRANT UPDATE (id) ON "Lot" TO supply_app;
  END IF;
END $$;

COMMIT;
