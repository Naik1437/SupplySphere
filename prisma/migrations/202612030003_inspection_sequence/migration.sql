ALTER TABLE "Inspection" ADD COLUMN sequence integer;
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY "batchId" ORDER BY "createdAt", id)::int AS position FROM "Inspection"
)
UPDATE "Inspection" i SET sequence=ranked.position FROM ranked WHERE i.id=ranked.id;
ALTER TABLE "Inspection" ALTER COLUMN sequence SET NOT NULL;
ALTER TABLE "Inspection" ADD CONSTRAINT "inspection_sequence_positive" CHECK (sequence > 0);
CREATE UNIQUE INDEX "Inspection_batchId_sequence_key" ON "Inspection"("batchId", sequence);
