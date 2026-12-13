BEGIN;

ALTER TYPE "StockMovementType" ADD VALUE 'WASTAGE';
ALTER TYPE "StockMovementType" ADD VALUE 'STOCK_COUNT';
ALTER TYPE "StockMovementType" ADD VALUE 'CANCEL_RESTORE';

ALTER TABLE "InventoryItem"
    ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Uncategorized',
    ADD COLUMN "unitCost" DECIMAL(16,6) NOT NULL DEFAULT 0,
    ADD COLUMN "reorderQuantity" DECIMAL(12,3),
    ADD COLUMN "supplierName" TEXT,
    ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN "lastRestockedAt" TIMESTAMP(3),
    ADD COLUMN "notes" TEXT;

ALTER TABLE "StockMovement"
    ADD COLUMN "balanceAfter" DECIMAL(12,3),
    ADD COLUMN "unitCost" DECIMAL(16,6),
    ADD COLUMN "shortfall" DECIMAL(12,3) NOT NULL DEFAULT 0,
    ADD COLUMN "createdById" TEXT;

ALTER TABLE "OrderItem" ADD COLUMN "stockDeductedQuantity" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "MenuItemVariant" ADD COLUMN "stockUnavailable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ModifierOption" ADD COLUMN "stockUnavailable" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ModifierOptionIngredient" (
    "id" TEXT PRIMARY KEY,
    "modifierOptionId" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "scalesWithVariant" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ModifierOptionIngredient_modifierOptionId_fkey" FOREIGN KEY ("modifierOptionId")
        REFERENCES "ModifierOption"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ModifierOptionIngredient_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId")
        REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "InventoryItem_restaurantId_name_key" ON "InventoryItem"("restaurantId", "name");
CREATE UNIQUE INDEX "MenuItemVariant_menuItemId_id_key" ON "MenuItemVariant"("menuItemId", "id");
CREATE UNIQUE INDEX "ModifierOptionIngredient_modifierOptionId_inventoryItemId_key"
    ON "ModifierOptionIngredient"("modifierOptionId", "inventoryItemId");
CREATE INDEX "ModifierOptionIngredient_inventoryItemId_idx" ON "ModifierOptionIngredient"("inventoryItemId");

CREATE TABLE "MenuItemComponent" (
    "id" TEXT PRIMARY KEY,
    "menuItemId" TEXT NOT NULL,
    "componentMenuItemId" TEXT NOT NULL,
    "componentVariantId" TEXT,
    "quantity" DECIMAL(12,3) NOT NULL DEFAULT 1,
    CONSTRAINT "MenuItemComponent_no_self_component" CHECK ("menuItemId" <> "componentMenuItemId"),
    CONSTRAINT "MenuItemComponent_menuItemId_fkey" FOREIGN KEY ("menuItemId")
        REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MenuItemComponent_componentMenuItemId_fkey" FOREIGN KEY ("componentMenuItemId")
        REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MenuItemComponent_componentMenuItemId_componentVariantId_fkey"
        FOREIGN KEY ("componentMenuItemId", "componentVariantId")
        REFERENCES "MenuItemVariant"("menuItemId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MenuItemComponent_combo_dish_variant_key"
    ON "MenuItemComponent"("menuItemId", "componentMenuItemId", "componentVariantId");
-- Ordinary unique indexes allow multiple NULLs. Keep one row for a component without a variant.
CREATE UNIQUE INDEX "MenuItemComponent_combo_dish_without_variant_key"
    ON "MenuItemComponent"("menuItemId", "componentMenuItemId") WHERE "componentVariantId" IS NULL;
CREATE INDEX "MenuItemComponent_componentMenuItemId_componentVariantId_idx"
    ON "MenuItemComponent"("componentMenuItemId", "componentVariantId");

COMMIT;
