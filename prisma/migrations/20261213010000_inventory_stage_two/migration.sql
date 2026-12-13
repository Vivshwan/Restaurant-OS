BEGIN;
ALTER TABLE "OrderItem" ADD COLUMN "inventorySnapshot" JSONB;
ALTER TABLE "InventoryItem" ADD COLUMN "needsStockCount" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StockMovement"
    ADD COLUMN "inventoryOrderItemId" TEXT,
    ADD COLUMN "supplierName" TEXT,
    ADD COLUMN "invoiceNumber" TEXT,
    ADD COLUMN "invoiceDate" DATE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_inventoryOrderItemId_fkey"
    FOREIGN KEY ("inventoryOrderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "StockMovement_inventoryOrderItemId_idx" ON "StockMovement"("inventoryOrderItemId");
COMMIT;
