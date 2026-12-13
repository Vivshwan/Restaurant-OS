import { Prisma } from "@/generated/prisma/client";
import { AdminMutationError } from "@/lib/admin-mutation";
import { prisma } from "@/lib/prisma";
import type { InventoryMapping } from "@/validations/inventory";
import { refreshInventoryAvailability } from "./availability";
import { loadInventoryCatalog, resolveDish } from "./consumption";
import { lockRestaurantStock } from "./order-stock";

export async function saveInventoryMapping(restaurantId: string, input: InventoryMapping) {
  return prisma.$transaction(async (db) => {
    await lockRestaurantStock(db, restaurantId);
    const { id, action } = input;
    const catalog = await loadInventoryCatalog(db, restaurantId);
    if (!(action === "modifier" ? catalog.options.has(id) : catalog.dishes.has(id))) {
      throw new AdminMutationError("Mapping target not found in this restaurant.", 404);
    }
    if (action === "combo") {
      const dish = catalog.dishes.get(id)!;
      for (const { componentMenuItemId, componentVariantId } of input.lines) {
        const component = catalog.dishes.get(componentMenuItemId);
        if (!component || (componentVariantId && !component.variants.some((variant) => variant.id === componentVariantId))) {
          throw new AdminMutationError("A component or its selected size does not belong to this restaurant and dish.", 400);
        }
      }
      dish.components = input.lines.map(({ quantity, ...line }) => ({ ...line, quantity: new Prisma.Decimal(quantity) }));
      try {
        // An edit can make an ancestor exceed the nesting limit even if this combo is valid by itself.
        for (const dishId of catalog.dishes.keys()) resolveDish(catalog, dishId);
      } catch (cause) {
        throw new AdminMutationError(cause instanceof Error ? cause.message : "Invalid combo structure.", 400);
      }
      await db.menuItemComponent.deleteMany({ where: { menuItemId: id, menuItem: { restaurantId } } });
      if (input.lines.length) await db.menuItemComponent.createMany({ data: input.lines.map((line) => ({ ...line, menuItemId: id })) });
    } else {
      const ids = input.lines.map(({ inventoryItemId }) => inventoryItemId);
      const count = await db.inventoryItem.count({ where: { restaurantId, id: { in: ids }, isActive: true } });
      if (count !== ids.length) throw new AdminMutationError("Select active ingredients from this restaurant.", 400);
      if (action === "recipe") {
        await db.recipe.deleteMany({ where: { menuItemId: id, menuItem: { restaurantId } } });
        if (input.lines.length) await db.recipe.createMany({ data: input.lines.map(({ quantity, inventoryItemId }) => ({
          menuItemId: id, inventoryItemId, quantityRequired: quantity,
        })) });
      } else {
        await db.modifierOptionIngredient.deleteMany({ where: { modifierOptionId: id, modifierOption: { group: { restaurantId } } } });
        if (input.lines.length) await db.modifierOptionIngredient.createMany({
          data: input.lines.map((line) => ({ ...line, modifierOptionId: id })),
        });
      }
    }
    await refreshInventoryAvailability(db, restaurantId, action === "modifier" ? { optionIds: [id] } : { dishIds: [id] },
      action === "combo" ? catalog : undefined);
    return "Inventory mapping saved.";
  }, { maxWait: 5000, timeout: 10000 });
}

export async function getInventoryMappings(restaurantId: string) {
  const [catalog, categories, groups] = await Promise.all([
    loadInventoryCatalog(prisma, restaurantId),
    prisma.category.findMany({
      where: { restaurantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, menuItems: {
        where: { restaurantId }, orderBy: { name: "asc" },
        select: { id: true, name: true, isAvailable: true, isArchived: true, stockUnavailable: true, variants: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true, portionFactor: true, stockUnavailable: true },
        } },
      } },
    }),
    prisma.modifierGroup.findMany({
      where: { restaurantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, options: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, isArchived: true } } },
    }),
  ]);
  return {
    categories: categories.map(({ menuItems, ...category }) => ({ ...category, dishes: menuItems.map(({ variants, ...dish }) => ({
      ...dish, variants: variants.map(({ portionFactor, ...variant }) => ({ ...variant, portionFactor: portionFactor.toString() })),
    })) })),
    groups,
    dishes: [...catalog.dishes.values()].map(({ id, recipes, components }) => ({
      id, recipe: recipes.map(({ inventoryItemId, quantityRequired }) => ({ inventoryItemId, quantity: quantityRequired.toString() })),
      components: components.map(({ quantity, ...component }) => ({ ...component, quantity: quantity.toString() })),
    })),
    options: [...catalog.options.values()].map(({ id, ingredients }) => ({
      id, ingredients: ingredients.map(({ inventoryItemId, quantity, scalesWithVariant }) => ({
        inventoryItemId, quantity: quantity.toString(), scalesWithVariant,
      })),
    })),
  };
}
