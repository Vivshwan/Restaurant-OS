import { parseArgs } from "node:util";
import { SeedConfigurationError } from "../prisma/seed-safety";
import { databaseHost, reportInventoryError } from "./inventory-database";

async function main() {
  const { values } = parseArgs({ options: { confirm: { type: "boolean" }, host: { type: "string" } } });
  const host = databaseHost();
  console.log(`Database host — ${host}`);
  if (values.confirm) {
    if (process.env.ALLOW_DATA_RESET !== "true" || values.host !== host) {
      throw new SeedConfigurationError("Reset requires --confirm, ALLOW_DATA_RESET=true, and --host exactly matching DATABASE_URL.");
    }
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_RESET !== "true") {
      throw new SeedConfigurationError("Production reset requires ALLOW_PRODUCTION_RESET=true.");
    }
  }
  const { prisma } = await import("../src/lib/prisma");
  const flagged = { stockUnavailable: true };
  const clearFlag = { stockUnavailable: false };
  try {
    if (!values.confirm) {
      console.log("Dry run. Rows affected across all restaurants.");
      console.table({
        StockMovement: await prisma.stockMovement.count(),
        ModifierOptionIngredient: await prisma.modifierOptionIngredient.count(),
        MenuItemComponent: await prisma.menuItemComponent.count(),
        Recipe: await prisma.recipe.count(),
        InventoryItem: await prisma.inventoryItem.count(),
        MenuItemStockFlags: await prisma.menuItem.count({ where: flagged }),
        MenuItemVariantStockFlags: await prisma.menuItemVariant.count({ where: flagged }),
        ModifierOptionStockFlags: await prisma.modifierOption.count({ where: flagged }),
      });
      return;
    }

    const modifierIngredients = await prisma.modifierOptionIngredient.deleteMany();
    const comboComponents = await prisma.menuItemComponent.deleteMany();
    const recipes = await prisma.recipe.deleteMany();
    // Commit these two deletes together so a failed inventory delete cannot leave balances without a ledger.
    const [movements, items] = await prisma.$transaction([
      prisma.stockMovement.deleteMany(),
      prisma.inventoryItem.deleteMany(),
    ]);
    // Raw SQL leaves the existing MenuItem updatedAt timestamp untouched.
    const menuFlags = await prisma.$executeRaw`UPDATE "MenuItem" SET "stockUnavailable" = false WHERE "stockUnavailable" = true`;
    const variantFlags = await prisma.menuItemVariant.updateMany({ where: flagged, data: clearFlag });
    const optionFlags = await prisma.modifierOption.updateMany({ where: flagged, data: clearFlag });
    console.table({
      StockMovement: movements.count,
      ModifierOptionIngredient: modifierIngredients.count,
      MenuItemComponent: comboComponents.count,
      Recipe: recipes.count,
      InventoryItem: items.count,
      MenuItemStockFlags: menuFlags,
      MenuItemVariantStockFlags: variantFlags.count,
      ModifierOptionStockFlags: optionFlags.count,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(reportInventoryError);
