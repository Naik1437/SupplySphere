-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "webhookKeyVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Reservation" ADD COLUMN     "consumed" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Batch" ADD COLUMN     "scrap" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "scrapReason" TEXT;

-- CreateTable
CREATE TABLE "Downtime" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Downtime_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Downtime_orderId_createdAt_idx" ON "Downtime"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "Downtime_createdAt_idx" ON "Downtime"("createdAt");

-- AddForeignKey
ALTER TABLE "Downtime" ADD CONSTRAINT "Downtime_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "WorkOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Itemised downtime keeps the historical total as one explicit opening entry.
INSERT INTO "Downtime" ("id","orderId","minutes","reason","actorId")
SELECT gen_random_uuid()::text, "id", "downtimeMin", 'Recorded before itemised downtime', 'migration' FROM "WorkOrder" WHERE "downtimeMin" > 0;
UPDATE "Reservation" SET "consumed" = "quantity" WHERE "status" = 'CONSUMED';

ALTER TABLE "Supplier" ADD CONSTRAINT "supplier_webhook_version_valid" CHECK ("webhookKeyVersion" >= 1);
ALTER TABLE "Reservation" ADD CONSTRAINT "reservation_consumed_valid" CHECK ("consumed" >= 0 AND "consumed" <= "quantity");
ALTER TABLE "Batch" ADD CONSTRAINT "batch_scrap_valid" CHECK ("scrap" >= 0 AND ("scrap" = 0 OR "scrapReason" IS NOT NULL));
ALTER TABLE "Downtime" ADD CONSTRAINT "downtime_minutes_valid" CHECK ("minutes" > 0);
CREATE TRIGGER downtime_append_only BEFORE UPDATE OR DELETE ON "Downtime" FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
