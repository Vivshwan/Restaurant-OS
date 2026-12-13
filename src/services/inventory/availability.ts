import type { Prisma } from "@/generated/prisma/client";
import { loadInventoryCatalog, resolveDish, resolveOption, type Catalog, type Consumption } from "./consumption";
import { zero } from "./units";

export function canMake(consumption: Consumption, balances: Map<string, Prisma.Decimal>) {
  let count: number | null = null;
  for (const [id, quantity] of consumption) {
    if (quantity.lte(0)) continue;
    const portions = Math.max(0, (balances.get(id) ?? zero).div(quantity).floor().toNumber());
    count = count === null ? portions : Math.min(count, portions);
  }
  return { canMake: count, untracked: count === null };
}

export async function inventoryBalances(db: Prisma.TransactionClient, restaurantId: string, ids: string[]) {
  if (!ids.length) return new Map<string, Prisma.Decimal>();
  const rows = await db.inventoryItem.findMany({ where: { restaurantId, id: { in: ids } }, select: { id: true, quantity: true } });
  return new Map(rows.map(({ id, quantity }) => [id, quantity]));
}

export async function refreshInventoryAvailability(db: Prisma.TransactionClient, restaurantId: string, changes: {
  ingredientIds?: string[]; dishIds?: string[]; optionIds?: string[];
}, catalog?: Catalog) {
  const ingredients = new Set(changes.ingredientIds);
  const dishIds = new Set(changes.dishIds);
  const optionIds = new Set(changes.optionIds);
  if (!ingredients.size && !dishIds.size && !optionIds.size) return;
  catalog ??= await loadInventoryCatalog(db, restaurantId);
  for (const dish of catalog.dishes.values()) {
    if (dish.recipes.some((line) => ingredients.has(line.inventoryItemId))) dishIds.add(dish.id);
  }
  for (const option of catalog.options.values()) {
    if (option.ingredients.some((line) => ingredients.has(line.inventoryItemId))) optionIds.add(option.id);
  }
  // Walk incoming component links so that indirect consumers are updated too.
  const parents = new Map<string, string[]>();
  for (const dish of catalog.dishes.values()) {
    for (const { componentMenuItemId } of dish.components) {
      const uses = parents.get(componentMenuItemId) ?? [];
      uses.push(dish.id);
      parents.set(componentMenuItemId, uses);
    }
  }
  for (const id of dishIds) for (const parent of parents.get(id) ?? []) dishIds.add(parent);

  const dishes = [...dishIds].flatMap((id) => {
    const dish = catalog.dishes.get(id);
    if (!dish) return [];
    const variants = dish.variants.map((variant) => ({ variant, consumption: resolveDish(catalog, id, variant.id) }));
    return [{ dish, variants, base: variants.length ? new Map() as Consumption : resolveDish(catalog, id) }];
  });
  const options = [...optionIds].flatMap((id) => {
    const option = catalog.options.get(id);
    return option ? [{ option, consumption: resolveOption(catalog, id) }] : [];
  });
  const all = [...dishes.flatMap(({ base, variants }) => [base, ...variants.map(({ consumption }) => consumption)]),
    ...options.map(({ consumption }) => consumption)];
  const balances = await inventoryBalances(db, restaurantId, [...new Set(all.flatMap((lines) => [...lines.keys()]))]);
  const unavailable = (lines: Consumption) => canMake(lines, balances).canMake === 0;

  const dishChanges = new Map<boolean, string[]>([[false, []], [true, []]]);
  const variantChanges = new Map<boolean, string[]>([[false, []], [true, []]]);
  const optionChanges = new Map<boolean, string[]>([[false, []], [true, []]]);
  for (const { dish, base, variants } of dishes) {
    for (const { variant, consumption } of variants) {
      const stockUnavailable = unavailable(consumption);
      if (variant.stockUnavailable !== stockUnavailable) variantChanges.get(stockUnavailable)!.push(variant.id);
    }
    const stockUnavailable = variants.length ? variants.every(({ consumption }) => unavailable(consumption)) : unavailable(base);
    if (dish.stockUnavailable !== stockUnavailable) dishChanges.get(stockUnavailable)!.push(dish.id);
  }
  for (const { option, consumption } of options) {
    const stockUnavailable = unavailable(consumption);
    if (option.stockUnavailable !== stockUnavailable) optionChanges.get(stockUnavailable)!.push(option.id);
  }
  for (const stockUnavailable of [false, true]) {
    const dishIds = dishChanges.get(stockUnavailable)!;
    const variantIds = variantChanges.get(stockUnavailable)!;
    const optionIds = optionChanges.get(stockUnavailable)!;
    if (dishIds.length) {
      await db.menuItem.updateMany({ where: { id: { in: dishIds }, restaurantId }, data: { stockUnavailable } });
    }
    if (variantIds.length) {
      await db.menuItemVariant.updateMany({ where: { id: { in: variantIds }, menuItem: { restaurantId } }, data: { stockUnavailable } });
    }
    if (optionIds.length) {
      await db.modifierOption.updateMany({ where: { id: { in: optionIds }, group: { restaurantId } }, data: { stockUnavailable } });
    }
  }
}
