BEGIN;

CREATE TYPE "StockMovementType" AS ENUM ('RESTOCK', 'ORDER_DEDUCTION', 'MANUAL_ADJUSTMENT');

ALTER TABLE "OrderItem" ADD COLUMN "stockDeducted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MenuItem" ADD COLUMN "stockUnavailable" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantityChange" DECIMAL(12,3) NOT NULL,
    "reason" TEXT,
    "orderItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StockMovement_inventoryItemId_createdAt_id_idx" ON "StockMovement"("inventoryItemId", "createdAt", "id");
CREATE INDEX "StockMovement_orderItemId_idx" ON "StockMovement"("orderItemId");
CREATE UNIQUE INDEX "StockMovement_inventoryItemId_orderItemId_key" ON "StockMovement"("inventoryItemId", "orderItemId");

ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "MenuItem" AS menu
SET "isAvailable" = false, "stockUnavailable" = true, "updatedAt" = CURRENT_TIMESTAMP
WHERE menu."isAvailable"
  AND EXISTS (
    SELECT 1 FROM "Recipe" AS recipe
    JOIN "InventoryItem" AS ingredient ON ingredient.id = recipe."inventoryItemId"
    WHERE recipe."menuItemId" = menu.id
      AND ingredient."restaurantId" = menu."restaurantId"
      AND ingredient.quantity <= 0
  );

COMMIT;
