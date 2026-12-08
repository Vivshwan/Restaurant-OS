import "server-only";
import { Prisma, StockMovementType } from "@/generated/prisma/client";

const noStock = new Prisma.Decimal(0);

export async function lockRestaurantStock(db: Prisma.TransactionClient, restaurantId: string) {
  // Order writes lock the table first. Stock and recipe writes share this restaurant lock.
  await db.$queryRaw`SELECT id FROM "Restaurant" WHERE id = ${restaurantId} FOR NO KEY UPDATE`;
}

export function depletedIngredient(restaurantId: string): Prisma.RecipeWhereInput {
  return { inventoryItem: { restaurantId, quantity: { lte: 0 } } };
}

async function refreshStockAvailability(db: Prisma.TransactionClient, restaurantId: string, inventoryItemIds: string[]) {
  if (!inventoryItemIds.length) return;

  const affected: Prisma.MenuItemWhereInput = {
    restaurantId,
    recipes: { some: { inventoryItemId: { in: inventoryItemIds }, inventoryItem: { restaurantId } } },
  };
  const depleted = depletedIngredient(restaurantId);
  await db.menuItem.updateMany({
    where: { ...affected, isAvailable: true, AND: { recipes: { some: depleted } } },
    data: { isAvailable: false, stockUnavailable: true },
  });
  await db.menuItem.updateMany({
    where: { ...affected, stockUnavailable: true, AND: { recipes: { none: depleted } } },
    data: { isAvailable: true, stockUnavailable: false },
  });
}

export async function setInventoryQuantities(
  db: Prisma.TransactionClient, restaurantId: string, quantities: Map<string, Prisma.Decimal>,
) {
  for (const [id, quantity] of quantities) {
    await db.inventoryItem.update({ where: { id, restaurantId }, data: { quantity } });
  }
  await refreshStockAvailability(db, restaurantId, [...quantities.keys()]);
}

export async function deductOrderStock(
  db: Prisma.TransactionClient, restaurantId: string, orderId: string, itemIds?: string[],
) {
  // Callers already hold the table and restaurant stock locks.
  const where: Prisma.OrderItemWhereInput = {
    orderId, order: { restaurantId }, menuItem: { restaurantId }, stockDeducted: false,
    id: itemIds ? { in: itemIds } : undefined,
  };
  const orderItems = await db.orderItem.findMany({
    where,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true, quantity: true, portionFactor: true,
      menuItem: {
        select: {
          recipes: {
            where: { inventoryItem: { restaurantId } },
            select: { inventoryItemId: true, quantityRequired: true, inventoryItem: { select: { quantity: true } } },
          },
        },
      },
    },
  });
  if (!orderItems.length) return;

  const balances = new Map<string, Prisma.Decimal>();
  const movements: Prisma.StockMovementCreateManyInput[] = [];
  for (const item of orderItems) {
    for (const recipe of item.menuItem.recipes) {
      const id = recipe.inventoryItemId;
      const available = Prisma.Decimal.max(noStock, balances.get(id) ?? recipe.inventoryItem.quantity);
      const requested = recipe.quantityRequired.times(item.quantity).times(item.portionFactor ?? 1)
        .toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
      const used = Prisma.Decimal.min(available, requested);
      const shortage = requested.minus(used);
      balances.set(id, available.minus(used));
      movements.push({
        inventoryItemId: id,
        orderItemId: item.id,
        type: StockMovementType.ORDER_DEDUCTION,
        quantityChange: used.negated(),
        reason: shortage.gt(0)
          ? `Requested ${requested.toFixed(3)}. Short by ${shortage.toFixed(3)}. Stock floored at zero.`
          : null,
      });
    }
  }

  await setInventoryQuantities(db, restaurantId, balances);
  if (movements.length) await db.stockMovement.createMany({ data: movements });
  await db.orderItem.updateMany({ where, data: { stockDeducted: true } });
}
