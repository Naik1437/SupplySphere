-- Measured in evidence/query-plans.txt: newest-first list endpoints sorted every row in scope at volume.
-- With these indexes the planner walks the index in order and stops after one page.
CREATE INDEX "Lot_createdAt_id_idx" ON "Lot"("createdAt" DESC, "id" DESC);
CREATE INDEX "Ledger_createdAt_id_idx" ON "Ledger"("createdAt" DESC, "id" DESC);
CREATE INDEX "Receipt_receivedAt_id_idx" ON "Receipt"("receivedAt" DESC, "id" DESC);
