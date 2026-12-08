BEGIN;

-- CreateEnum
CREATE TYPE "ModifierSelectionType" AS ENUM ('SINGLE', 'MULTIPLE');

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "badge" TEXT,
ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "itemName" TEXT,
ADD COLUMN     "portionFactor" DECIMAL(12,3),
ADD COLUMN     "selectedOptions" JSONB,
ADD COLUMN     "variantId" TEXT,
ADD COLUMN     "variantName" TEXT;

-- CreateTable
CREATE TABLE "MenuItemVariant" (
    "id" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "costPrice" DECIMAL(12,2),
    "portionFactor" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MenuItemVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModifierGroup" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "selectionType" "ModifierSelectionType" NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "minSelect" INTEGER NOT NULL DEFAULT 0,
    "maxSelect" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ModifierGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModifierOption" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "priceDelta" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isVeg" BOOLEAN NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ModifierOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MenuItemModifierGroup" (
    "menuItemId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MenuItemModifierGroup_pkey" PRIMARY KEY ("menuItemId","groupId")
);

-- CreateIndex
CREATE INDEX "MenuItemVariant_menuItemId_sortOrder_idx" ON "MenuItemVariant"("menuItemId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItemVariant_menuItemId_name_key" ON "MenuItemVariant"("menuItemId", "name");

-- CreateIndex
CREATE INDEX "ModifierGroup_restaurantId_sortOrder_idx" ON "ModifierGroup"("restaurantId", "sortOrder");

-- CreateIndex
CREATE INDEX "ModifierOption_groupId_sortOrder_idx" ON "ModifierOption"("groupId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ModifierOption_groupId_name_key" ON "ModifierOption"("groupId", "name");

-- CreateIndex
CREATE INDEX "MenuItemModifierGroup_menuItemId_sortOrder_idx" ON "MenuItemModifierGroup"("menuItemId", "sortOrder");

-- CreateIndex
CREATE INDEX "MenuItemModifierGroup_groupId_idx" ON "MenuItemModifierGroup"("groupId");

-- AddForeignKey
ALTER TABLE "MenuItemVariant" ADD CONSTRAINT "MenuItemVariant_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierGroup" ADD CONSTRAINT "ModifierGroup_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierOption" ADD CONSTRAINT "ModifierOption_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ModifierGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItemModifierGroup" ADD CONSTRAINT "MenuItemModifierGroup_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItemModifierGroup" ADD CONSTRAINT "MenuItemModifierGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ModifierGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep the compatibility price in sync with the designated variant, including
-- when the existing menu editor writes a base price.
CREATE UNIQUE INDEX "MenuItemVariant_one_default_idx"
ON "MenuItemVariant" ("menuItemId") WHERE "isDefault";

ALTER TABLE "MenuItemVariant" ADD CONSTRAINT "MenuItemVariant_positive_portion"
CHECK ("portionFactor" > 0);

CREATE FUNCTION "keep_default_variant_price"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    SELECT COALESCE((
        SELECT v."price" FROM "MenuItemVariant" v
        WHERE v."menuItemId" = NEW."id" AND v."isDefault"
    ), NEW."price") INTO NEW."price";
    RETURN NEW;
END;
$$;

CREATE TRIGGER "MenuItem_keep_default_variant_price"
BEFORE UPDATE OF "price" ON "MenuItem"
FOR EACH ROW EXECUTE FUNCTION "keep_default_variant_price"();

CREATE FUNCTION "sync_default_variant_price"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE "MenuItem" SET "price" = NEW."price"
    WHERE "id" = NEW."menuItemId" AND "price" IS DISTINCT FROM NEW."price";
    RETURN NEW;
END;
$$;

CREATE TRIGGER "MenuItemVariant_sync_default_price"
AFTER INSERT OR UPDATE OF "price", "menuItemId", "isDefault" ON "MenuItemVariant"
FOR EACH ROW WHEN (NEW."isDefault") EXECUTE FUNCTION "sync_default_variant_price"();

COMMIT;
