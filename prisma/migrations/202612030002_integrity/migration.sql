ALTER TABLE "Lot" ADD CONSTRAINT "lot_balance_valid" CHECK ("onHand" >= "reserved" AND "reserved" >= 0);
ALTER TABLE "Lot" ADD CONSTRAINT "lot_single_source" CHECK (num_nonnulls("receiptId", "batchId") = 1);
ALTER TABLE "PurchaseLine" ADD CONSTRAINT "purchase_qty_valid" CHECK (quantity > 0 AND "unitCostPaise" > 0 AND received BETWEEN 0 AND quantity);
ALTER TABLE "UnitConversion" ADD CONSTRAINT "conversion_positive" CHECK (multiplier > 0);
ALTER TABLE "Supplier" ADD CONSTRAINT "supplier_lead_valid" CHECK ("leadDays" BETWEEN 0 AND 365);
ALTER TABLE "Receipt" ADD CONSTRAINT "receipt_quantity_valid" CHECK (quantity > 0);
ALTER TABLE "BomVersion" ADD CONSTRAINT "bom_settings_valid" CHECK (version > 0 AND "minutesPerUnit" > 0);
ALTER TABLE "BomLine" ADD CONSTRAINT "component_quantity_valid" CHECK (quantity > 0 AND "basePerUnit" > 0);
ALTER TABLE "WorkOrder" ADD CONSTRAINT "work_values_valid" CHECK (quantity > 0 AND "downtimeMin" >= 0);
ALTER TABLE "Batch" ADD CONSTRAINT "batch_quantity_valid" CHECK (quantity > 0);
ALTER TABLE "Reservation" ADD CONSTRAINT "reservation_quantity_valid" CHECK (quantity > 0 AND status IN ('HELD','CONSUMED','CANCELED'));
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "purchase_state_valid" CHECK (status IN ('DRAFT','APPROVED','ACKNOWLEDGED','PARTIAL','RECEIVED'));
ALTER TABLE "WorkOrder" ADD CONSTRAINT "work_state_valid" CHECK (status IN ('DRAFT','RESERVED','RELEASED','CONSUMED','COMPLETE','CANCELED'));
ALTER TABLE "Batch" ADD CONSTRAINT "batch_state_valid" CHECK (status IN ('HOLD','RELEASED','DISPATCHED'));
ALTER TABLE "Inspection" ADD CONSTRAINT "inspection_result_valid" CHECK (result IN ('PASS','FAIL','HOLD'));
ALTER TABLE "User" ADD CONSTRAINT "user_plant_fk" FOREIGN KEY ("plantId") REFERENCES "Plant"(id);
ALTER TABLE "User" ADD CONSTRAINT "user_department_fk" FOREIGN KEY ("departmentId") REFERENCES "Department"(id);
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "purchase_department_fk" FOREIGN KEY ("departmentId") REFERENCES "Department"(id);
ALTER TABLE "WorkOrder" ADD CONSTRAINT "work_department_fk" FOREIGN KEY ("departmentId") REFERENCES "Department"(id);
ALTER TABLE "BomVersion" ADD CONSTRAINT "bom_plant_fk" FOREIGN KEY ("plantId") REFERENCES "Plant"(id);
ALTER TABLE "BomVersion" ADD CONSTRAINT "bom_department_fk" FOREIGN KEY ("departmentId") REFERENCES "Department"(id);
CREATE FUNCTION prevent_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Stock ledger is append only';
END;
$$;
CREATE TRIGGER ledger_append_only BEFORE UPDATE OR DELETE ON "Ledger" FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
CREATE TRIGGER ledger_no_truncate BEFORE TRUNCATE ON "Ledger" FOR EACH STATEMENT EXECUTE FUNCTION prevent_ledger_mutation();
