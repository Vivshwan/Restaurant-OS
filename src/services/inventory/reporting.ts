import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { canMake } from "./availability";
import { loadInventoryCatalog, resolveDish, resolveOption, type Consumption } from "./consumption";
import { lockRestaurantStock } from "./order-stock";
import { zero } from "./units";

export function costPerPortion(consumption: Consumption, costs: Map<string, Prisma.Decimal>) {
  return [...consumption].reduce((total, [id, quantity]) => total.plus(quantity.times(costs.get(id) ?? zero)), zero);
}

async function costing(db: Prisma.TransactionClient, restaurantId: string) {
  const catalog = await loadInventoryCatalog(db, restaurantId);
  const ingredients = await db.inventoryItem.findMany({ where: { restaurantId }, select: { id: true, unitCost: true, quantity: true } });
  const balances = new Map(ingredients.map(({ id, quantity }) => [id, quantity]));
  const costs = new Map(ingredients.map(({ id, unitCost }) => [id, unitCost]));
  const summarize = (consumption: Consumption, price: Prisma.Decimal) => {
    const cost = costPerPortion(consumption, costs);
    let limitingIngredientId: string | null = null;
    let lowest: Prisma.Decimal | null = null;
    for (const [id, amount] of consumption) {
      if (!amount.gt(0)) continue;
      const portions = Prisma.Decimal.max(zero, balances.get(id) ?? zero).div(amount);
      if (lowest === null || portions.lt(lowest)) {
        lowest = portions;
        limitingIngredientId = id;
      }
    }
    return {
      ...canMake(consumption, balances), costPerPortion: cost.toString(),
      projectedCostPrice: cost.toFixed(2, Prisma.Decimal.ROUND_HALF_UP),
      price: price.toFixed(2), limitingIngredientId,
      quantities: [...consumption].map(([inventoryItemId, quantity]) => ({ inventoryItemId, quantity: quantity.toString() })),
      margin: price.minus(cost).toFixed(2),
      marginPercent: price.gt(0) ? price.minus(cost).div(price).times(100).toFixed(2) : null,
      marginNegative: price.lt(cost),
      marginBelowTarget: price.gt(0) && price.minus(cost).lt(price.times("0.25")),
    };
  };
  const dishes = [...catalog.dishes.values()].map((dish) => {
    // The menu item's price mirrors its default variant in the existing catalog.
    const defaultSize = dish.variants.find(({ isDefault }) => isDefault);
    return { id: dish.id, name: dish.name, currentCostPrice: dish.costPrice?.toFixed(2) ?? null,
      ...summarize(resolveDish(catalog, dish.id, defaultSize?.id), dish.price),
      variants: dish.variants.map((variant) => ({
        id: variant.id, name: variant.name, currentCostPrice: variant.costPrice?.toFixed(2) ?? null,
        ...summarize(resolveDish(catalog, dish.id, variant.id), variant.price),
      })) };
  });
  const options = [...catalog.options.keys()].map((id) => ({ id, ...canMake(resolveOption(catalog, id), balances) }));
  return { dishes, options };
}

export async function syncCostPrices(restaurantId: string) {
  // Apply one dish at a time. A retry simply recalculates and overwrites the same cost fields.
  const { dishes } = await costing(prisma, restaurantId);
  const price = (cost: string) => new Prisma.Decimal(cost).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  for (const dish of dishes) {
    if (dish.untracked && dish.variants.every((variant) => variant.untracked)) continue;
    await prisma.$transaction(async (db) => {
      await lockRestaurantStock(db, restaurantId);
      if (!dish.untracked) await db.menuItem.updateMany({ where: { id: dish.id, restaurantId },
        data: { costPrice: price(dish.costPerPortion) } });
      for (const variant of dish.variants) {
        if (variant.untracked) continue;
        await db.menuItemVariant.updateMany({ where: { id: variant.id, menuItemId: dish.id, menuItem: { restaurantId } },
          data: { costPrice: price(variant.costPerPortion) } });
      }
    }, { maxWait: 5000, timeout: 10000 });
  }
  return "Cost prices synced.";
}

export async function getInventoryReport(restaurantId: string, now = new Date()) {
  const day = 86_400_000;
  const cutoff = new Date(now.getTime() - 14 * day);
  const ingredients = await prisma.inventoryItem.findMany({ where: { restaurantId }, orderBy: { name: "asc" } });
  const usage = await prisma.stockMovement.groupBy({
    by: ["inventoryItemId"], where: { type: "ORDER_DEDUCTION", createdAt: { gte: cutoff, lte: now }, inventoryItem: { restaurantId } },
    _sum: { quantityChange: true },
  });
  const usedById = new Map(usage.map(({ inventoryItemId, _sum }) => [inventoryItemId, _sum.quantityChange?.negated() ?? zero]));
  const reorder = new Map<string | null, { id: string; name: string; unit: string; suggestedQuantity: string }[]>();
  const statistics = ingredients.map((item) => {
    const dataDays = Math.min(14, Math.floor((now.getTime() - item.createdAt.getTime()) / day));
    const average = (usedById.get(item.id) ?? zero).div(Math.max(1, dataDays));
    if (item.isActive && item.quantity.lte(item.lowStockThreshold)) {
      const rows = reorder.get(item.supplierName) ?? [];
      rows.push({ id: item.id, name: item.name, unit: item.unit,
        suggestedQuantity: (item.reorderQuantity ?? item.lowStockThreshold.times(2).minus(item.quantity)).toFixed(3) });
      reorder.set(item.supplierName, rows);
    }
    return { id: item.id, averageDailyUsage: average.toFixed(3),
      estimatedDaysLeft: dataDays >= 7 && average.gt(0) ? Prisma.Decimal.max(zero, item.quantity).div(average).toFixed(1) : null };
  });
  return { ...await costing(prisma, restaurantId), usage: statistics,
    unavailableDishes: await prisma.menuItem.count({ where: { restaurantId, isArchived: false,
      category: { isArchived: false }, stockUnavailable: true } }),
    reorder: [...reorder].map(([supplier, ingredients]) => ({ supplier, ingredients })) };
}

export type InventoryReport = Awaited<ReturnType<typeof getInventoryReport>>;
