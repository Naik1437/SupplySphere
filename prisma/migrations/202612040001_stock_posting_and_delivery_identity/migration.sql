BEGIN;

-- Historical delivery references cannot be inferred. New receipts supply both fields.
ALTER TABLE "Receipt" ADD COLUMN "deliveryReference" TEXT, ADD COLUMN "receivedBinId" TEXT;
CREATE UNIQUE INDEX "Receipt_lineId_deliveryReference_key" ON "Receipt"("lineId", "deliveryReference");
ALTER TABLE "Receipt" ADD CONSTRAINT "receipt_delivery_identity_valid" CHECK (
  ("deliveryReference" IS NULL AND "receivedBinId" IS NULL) OR
  ("deliveryReference" IS NOT NULL AND "receivedBinId" IS NOT NULL AND "deliveryReference" ~ '^[A-Z0-9][A-Z0-9._/-]{0,79}$')
);

-- Preserve historical balances and require reconciliation before changing the write path.
LOCK TABLE "Lot", "Ledger" IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Lot" l LEFT JOIN "Ledger" m ON m."lotId" = l.id
    GROUP BY l.id HAVING l."onHand" <> COALESCE(SUM(m."quantityDelta"), 0)
      OR l.reserved <> COALESCE(SUM(m."reservedDelta"), 0)
  ) THEN
    RAISE EXCEPTION 'Reconcile stock balances before installing ledger posting';
  END IF;
END $$;

CREATE FUNCTION public.require_empty_new_lot() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW."onHand" <> 0 OR NEW.reserved <> 0 THEN
    RAISE check_violation USING MESSAGE = 'New lots must start empty and receive stock through the ledger';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER lot_starts_empty BEFORE INSERT ON "Lot"
FOR EACH ROW EXECUTE FUNCTION public.require_empty_new_lot();

-- The runtime login can insert movements but only this trigger updates lot balances.
CREATE FUNCTION public.post_stock_movement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  UPDATE public."Lot"
  SET "onHand" = "onHand" + NEW."quantityDelta", reserved = reserved + NEW."reservedDelta"
  WHERE id = NEW."lotId";
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.post_stock_movement() FROM PUBLIC;
CREATE TRIGGER ledger_posts_balance AFTER INSERT ON "Ledger"
FOR EACH ROW EXECUTE FUNCTION public.post_stock_movement();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supply_app') THEN
    REVOKE UPDATE ON "Lot", "Receipt" FROM supply_app;
    -- SELECT FOR UPDATE requires an UPDATE privilege. Grant only a harmless column and
    -- prevent updates to it so the runtime can still take row locks for allocation.
    GRANT UPDATE (id) ON "Lot" TO supply_app;
  END IF;
END $$;

CREATE FUNCTION public.prevent_lot_id_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE check_violation USING MESSAGE = 'Lot identity is immutable';
END $$;

CREATE TRIGGER lot_identity_immutable BEFORE UPDATE OF id ON "Lot"
FOR EACH ROW EXECUTE FUNCTION public.prevent_lot_id_update();

COMMIT;
