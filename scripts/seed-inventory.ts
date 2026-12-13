import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { requireSeedPermission, SeedConfigurationError } from "../prisma/seed-safety";
import { Prisma, type PrismaClient } from "../src/generated/prisma/client";
import { inventoryBaseUnitSchema } from "../src/lib/inventory-units";
import { ingredients } from "./inventory-catalog";
import { databaseHost, reportInventoryError } from "./inventory-database";
import { inventoryPlan, printInventoryPlan } from "./inventory-plan";

async function seed(db: PrismaClient, plan: Awaited<ReturnType<typeof inventoryPlan>>) {
  const restaurantId = plan.restaurant.id;
  const ingredientIds = new Map<string, string>();
  let openingRestocks = 0;
  const runStartedAt = new Date();
  for (const [name, baseUnit, category, openingStock, lowStockThreshold, reorderQuantity, unitCost] of ingredients) {
    const unit = inventoryBaseUnitSchema.parse(baseUnit);
    const key = { restaurantId, name };
    const metadata = { category, lowStockThreshold, reorderQuantity, unitCost };
    // The nested create commits the balance and its opening movement together.
    const openingMovementId = randomUUID();
    const upsert = () => db.inventoryItem.upsert({
      where: { restaurantId_name: key, unit },
      update: metadata,
      create: {
        ...key, ...metadata, unit, quantity: openingStock, lastRestockedAt: runStartedAt,
        stockMovements: {
          create: {
            id: openingMovementId, type: "RESTOCK", reason: "Opening stock", quantityChange: openingStock,
            balanceAfter: openingStock, unitCost,
          },
        },
      },
      select: { id: true, stockMovements: { where: { id: openingMovementId }, select: { id: true } } },
    });
    let item;
    try {
      item = await upsert();
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      const existing = await db.inventoryItem.findUnique({ where: { restaurantId_name: key }, select: { unit: true } });
      if (existing && existing.unit !== unit) {
        throw new SeedConfigurationError(`${name} uses "${existing.unit}" and must use "${unit}". Reconcile legacy inventory before seeding.`);
      }
      item = await upsert();
    }
    openingRestocks += item.stockMovements.length;
    ingredientIds.set(name, item.id);
  }

  const ingredientId = (name: string) => {
    const id = ingredientIds.get(name);
    if (!id) throw new SeedConfigurationError(`No seed ingredient exists for "${name}".`);
    return id;
  };
  for (const { dish, ingredient, quantity } of plan.recipeRows) {
    const key = { menuItemId: dish.id, inventoryItemId: ingredientId(ingredient) };
    await db.recipe.upsert({
      where: { menuItemId_inventoryItemId: key },
      create: { ...key, quantityRequired: quantity },
      update: { quantityRequired: quantity },
    });
  }
  for (const { option, ingredient, quantity, scalesWithVariant } of plan.optionRows) {
    const key = { modifierOptionId: option.id, inventoryItemId: ingredientId(ingredient) };
    await db.modifierOptionIngredient.upsert({
      where: { modifierOptionId_inventoryItemId: key },
      create: { ...key, quantity, scalesWithVariant },
      update: { quantity, scalesWithVariant },
    });
  }
  for (const { menuItemId, componentMenuItemId, componentVariantId } of plan.componentRows) {
    if (componentVariantId === null) {
      // Prisma's compound unique input cannot represent NULL. Target the partial index directly.
      await db.$executeRaw`
        INSERT INTO "MenuItemComponent" ("id", "menuItemId", "componentMenuItemId", "quantity")
        VALUES (${randomUUID()}, ${menuItemId}, ${componentMenuItemId}, 1)
        ON CONFLICT ("menuItemId", "componentMenuItemId") WHERE "componentVariantId" IS NULL
        DO UPDATE SET "quantity" = EXCLUDED."quantity"
      `;
    } else {
      const key = { menuItemId, componentMenuItemId, componentVariantId };
      await db.menuItemComponent.upsert({
        where: { menuItemId_componentMenuItemId_componentVariantId: key },
        create: { ...key, quantity: 1 },
        update: { quantity: 1 },
      });
    }
  }
  console.log("\nInventory seed complete.");
  console.table({
    ingredientsUpserted: ingredients.length,
    openingRestocksCreated: openingRestocks,
    recipesUpserted: plan.recipeRows.length,
    modifierIngredientsUpserted: plan.optionRows.length,
    comboComponentsUpserted: plan.componentRows.length,
  });
}

async function main() {
  const { values } = parseArgs({
    options: { "dry-run": { type: "boolean" }, "restaurant-id": { type: "string" } },
  });
  requireSeedPermission();
  console.log(`Database host — ${databaseHost()}`);
  const { prisma } = await import("../src/lib/prisma");
  try {
    const plan = await inventoryPlan(prisma, values["restaurant-id"]);
    printInventoryPlan(plan);
    if (values["dry-run"]) return;
    if (plan.blockers.length) throw new SeedConfigurationError("Resolve the listed blockers before seeding.");
    await seed(prisma, plan);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(reportInventoryError);
