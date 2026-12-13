import type { Prisma } from "@/generated/prisma/client";
import { canMake, inventoryBalances } from "@/services/inventory/availability";
import { addConsumption, loadInventoryCatalog, perPortionConsumption, serializeConsumption, type Consumption } from "@/services/inventory/consumption";
import { modifierLimits, type OrderInput } from "@/validations/order";

export class OrderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function priceOrderItems(
  db: Prisma.TransactionClient, restaurantId: string, lines: OrderInput["items"],
) {
  const items = await db.menuItem.findMany({
    where: { restaurantId, id: { in: [...new Set(lines.map(({ menuItemId }) => menuItemId))] } },
    select: {
      id: true, name: true, price: true, isAvailable: true, isArchived: true, stockUnavailable: true,
      category: { select: { isArchived: true } },
      variants: { select: { id: true, name: true, price: true, isAvailable: true, stockUnavailable: true, portionFactor: true } },
      modifierGroups: {
        where: { group: { restaurantId } },
        orderBy: [{ sortOrder: "asc" }, { group: { sortOrder: "asc" } }, { groupId: "asc" }],
        select: { group: { select: {
          name: true, selectionType: true, isRequired: true, minSelect: true, maxSelect: true, isArchived: true,
          options: {
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            select: { id: true, name: true, priceDelta: true, isAvailable: true, stockUnavailable: true, isArchived: true },
          },
        } } },
      },
    },
  });
  const menu = new Map(items.map((item) => [item.id, item]));

  const priced = lines.map(({ menuItemId, variantId, optionIds, quantity, note }) => {
    const item = menu.get(menuItemId);
    if (!item) throw new OrderError("An item is no longer on this menu.", 400);
    if (!item.isAvailable || item.isArchived || item.stockUnavailable || item.category.isArchived) {
      throw new OrderError(`${item.name} is unavailable.`, 409);
    }

    const variant = item.variants.find(({ id }) => id === variantId);
    if (!variantId && item.variants.length) throw new OrderError(`Choose a size for ${item.name}.`, 400);
    if (variantId && !variant) throw new OrderError(`That size does not belong to ${item.name}.`, 400);
    if (variant && (!variant.isAvailable || variant.stockUnavailable)) throw new OrderError(`${variant.name} is unavailable.`, 409);

    const remaining = new Set(optionIds);
    if (remaining.size !== optionIds.length) throw new OrderError("Choose each option only once.", 400);
    const selectedOptions: { optionId: string; name: string; priceDelta: string }[] = [];
    let unitPrice = variant?.price ?? item.price;
    for (const { group } of item.modifierGroups) {
      if (group.isArchived) {
        if (group.options.some(({ id }) => remaining.has(id))) {
          throw new OrderError(`${group.name} is unavailable.`, 409);
        }
        continue;
      }
      let count = 0;
      for (const option of group.options) {
        if (!remaining.delete(option.id)) continue;
        if (option.isArchived || !option.isAvailable || option.stockUnavailable) throw new OrderError(`${option.name} is unavailable.`, 409);
        selectedOptions.push({ optionId: option.id, name: option.name, priceDelta: option.priceDelta.toFixed(2) });
        unitPrice = unitPrice.plus(option.priceDelta);
        count++;
      }
      const { minimum, maximum } = modifierLimits(group);
      if (count < minimum) throw new OrderError(`Choose at least ${minimum} option(s) for ${group.name}.`, 400);
      if (count > maximum) throw new OrderError(`Choose at most ${maximum} option(s) for ${group.name}.`, 400);
    }
    if (remaining.size) throw new OrderError(`An option does not belong to ${item.name}.`, 400);
    if (unitPrice.lt(0) || unitPrice.gt("9999999999.99")) {
      throw new OrderError(`The selected price for ${item.name} is outside the supported range.`, 409);
    }
    return {
      menuItemId, quantity, note: note || null, unitPrice, selectedOptions,
      itemName: item.name, variantId: variant?.id ?? null, variantName: variant?.name ?? null,
      portionFactor: variant?.portionFactor ?? null,
    };
  });
  const catalog = await loadInventoryCatalog(db, restaurantId);
  const consumption = priced.map((line) => perPortionConsumption(line, catalog));
  const balances = await inventoryBalances(db, restaurantId, [...new Set(consumption.flatMap((map) => [...map.keys()]))]);
  const running: Consumption = new Map(balances);
  return priced.map((line, index) => {
    const portion = consumption[index];
    const available = canMake(portion, running).canMake;
    if (available !== null && line.quantity > available) throw new OrderError(`Only ${available} left for ${line.itemName}.`, 409);
    const negative = new Map([...portion].map(([id, amount]) => [id, amount.times(-line.quantity)]));
    addConsumption(running, negative);
    return { ...line, inventorySnapshot: serializeConsumption(portion) };
  });
}
