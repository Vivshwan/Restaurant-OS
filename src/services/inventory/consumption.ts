import { Prisma } from "@/generated/prisma/client";
import { roundQuantity, zero } from "./units";

export type Consumption = Map<string, Prisma.Decimal>;
const dishSelect = {
  id: true, name: true, price: true, costPrice: true, stockUnavailable: true,
  variants: { select: { id: true, name: true, costPrice: true, portionFactor: true, price: true, stockUnavailable: true, isDefault: true } },
  recipes: { select: { inventoryItemId: true, quantityRequired: true, inventoryItem: { select: { restaurantId: true } } } },
  components: { select: { componentMenuItemId: true, componentVariantId: true, quantity: true } },
} satisfies Prisma.MenuItemSelect;
const optionSelect = {
  id: true, stockUnavailable: true,
  ingredients: { select: { inventoryItemId: true, quantity: true, scalesWithVariant: true, inventoryItem: { select: { restaurantId: true } } } },
} satisfies Prisma.ModifierOptionSelect;
export type Dish = Prisma.MenuItemGetPayload<{ select: typeof dishSelect }>;
export type Option = Prisma.ModifierOptionGetPayload<{ select: typeof optionSelect }>;
export type Catalog = Awaited<ReturnType<typeof loadInventoryCatalog>>;

export async function loadInventoryCatalog(db: Prisma.TransactionClient, restaurantId: string) {
  const dishes = await db.menuItem.findMany({ where: { restaurantId }, select: dishSelect });
  const options = await db.modifierOption.findMany({ where: { group: { restaurantId } }, select: optionSelect });
  return {
    restaurantId,
    dishes: new Map(dishes.map((dish) => [dish.id, dish])),
    options: new Map(options.map((option) => [option.id, option])),
  };
}

export function addConsumption(target: Consumption, source: Iterable<[string, Prisma.Decimal]>, factor = new Prisma.Decimal(1)) {
  for (const [id, amount] of source) target.set(id, (target.get(id) ?? zero).plus(amount.times(factor)));
}

export function resolveDish(catalog: Catalog, dishId: string, variantId?: string | null, snapshotFactor?: Prisma.Decimal | null,
  parents: string[] = []): Consumption {
  if (parents.includes(dishId)) throw new Error("Combo contains a cycle.");
  if (parents.length > 3) throw new Error("Combo nesting exceeds three levels.");
  const dish = catalog.dishes.get(dishId);
  if (!dish) throw new Error("A combo component is outside this restaurant or no longer exists.");
  const factor = snapshotFactor ?? dish.variants.find(({ id }) => id === variantId)?.portionFactor ?? new Prisma.Decimal(1);
  const result: Consumption = new Map();
  for (const recipe of dish.recipes) {
    if (recipe.inventoryItem.restaurantId !== catalog.restaurantId) throw new Error("An ingredient is outside this restaurant.");
    addConsumption(result, [[recipe.inventoryItemId, recipe.quantityRequired]], factor);
  }
  for (const component of dish.components) {
    const child = resolveDish(catalog, component.componentMenuItemId, component.componentVariantId, null, [...parents, dishId]);
    addConsumption(result, child, component.quantity.times(factor));
  }
  return result;
}

export function resolveOption(catalog: Catalog, id: string, variantFactor = new Prisma.Decimal(1)): Consumption {
  const result: Consumption = new Map();
  for (const line of catalog.options.get(id)?.ingredients ?? []) {
    if (line.inventoryItem.restaurantId !== catalog.restaurantId) throw new Error("An ingredient is outside this restaurant.");
    const quantity = line.scalesWithVariant ? line.quantity.times(variantFactor) : line.quantity;
    addConsumption(result, [[line.inventoryItemId, quantity]]);
  }
  return result;
}

type OrderLine = {
  menuItemId: string; quantity: number; variantId?: string | null; portionFactor?: Prisma.Decimal | null;
  selectedOptions?: Prisma.JsonValue; inventorySnapshot?: Prisma.JsonValue;
};

function snapshotOptionIds(options: Prisma.JsonValue | undefined) {
  if (!Array.isArray(options)) return [];
  return options.flatMap((option) => {
    if (!option || typeof option !== "object" || Array.isArray(option) || typeof option.optionId !== "string") return [];
    return [option.optionId];
  });
}

export function perPortionConsumption(line: OrderLine, catalog?: Catalog): Consumption {
  let perPortion: Consumption;
  if (line.inventorySnapshot && typeof line.inventorySnapshot === "object" && !Array.isArray(line.inventorySnapshot)) {
    perPortion = new Map(Object.entries(line.inventorySnapshot).map(([id, amount]) => {
      if (typeof amount !== "string") throw new Error("Invalid order ingredient snapshot.");
      return [id, new Prisma.Decimal(amount)];
    }));
  } else {
    if (!catalog) throw new Error("An inventory catalog is required for an order without an ingredient snapshot.");
    perPortion = resolveDish(catalog, line.menuItemId, line.variantId, line.portionFactor);
    const factor = line.portionFactor ?? catalog.dishes.get(line.menuItemId)?.variants
      .find(({ id }) => id === line.variantId)?.portionFactor;
    for (const optionId of new Set(snapshotOptionIds(line.selectedOptions))) {
      addConsumption(perPortion, resolveOption(catalog, optionId, factor));
    }
  }
  return perPortion;
}

export function resolveConsumption(line: OrderLine, catalog?: Catalog): Consumption {
  const result: Consumption = new Map();
  for (const [id, perPortionAmount] of perPortionConsumption(line, catalog)) {
    const rounded = roundQuantity(perPortionAmount.times(line.quantity));
    if (rounded.gt(0)) result.set(id, rounded);
  }
  return result;
}

export function serializeConsumption(consumption: Consumption) {
  return Object.fromEntries([...consumption].sort(([a], [b]) => a.localeCompare(b))
    .map(([id, amount]) => [id, amount.toString()]));
}
