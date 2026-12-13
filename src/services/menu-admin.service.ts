import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { AdminMutationError, isPrismaError } from "@/lib/admin-mutation";
import { dishImageSrc } from "@/lib/dish-image";
import { prisma } from "@/lib/prisma";
import { refreshInventoryAvailability } from "@/services/inventory/availability";
import { loadInventoryCatalog, resolveDish } from "@/services/inventory/consumption";
import { lockRestaurantStock } from "@/services/inventory/order-stock";
import type { MenuMutation } from "@/validations/menu";

export async function getAdminMenu(restaurantId: string) {
  const [categories, inventoryCatalog] = await Promise.all([prisma.category.findMany({
    where: { restaurantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    select: {
      id: true, name: true, sortOrder: true, isArchived: true,
      menuItems: {
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true, categoryId: true, name: true, description: true, price: true,
          costPrice: true, isVeg: true, isAvailable: true, stockUnavailable: true, imageUrl: true, badge: true, isArchived: true,
          updatedAt: true,
          orderItems: { take: 1, select: { id: true } },
          variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
          modifierGroups: { where: { group: { restaurantId } }, select: { groupId: true } },
          recipes: {
            where: { inventoryItem: { restaurantId } },
            orderBy: [{ inventoryItem: { name: "asc" } }, { id: "asc" }],
            select: { inventoryItemId: true, quantityRequired: true },
          },
        },
      },
    },
  }), loadInventoryCatalog(prisma, restaurantId)]);

  return categories.map(({ menuItems, ...category }) => ({
    ...category,
    hasOrderHistory: menuItems.some(({ orderItems }) => orderItems.length > 0),
    items: menuItems.map(({ recipes, orderItems, variants, modifierGroups, imageUrl, updatedAt, ...item }) => ({
      ...item, price: item.price.toFixed(2), costPrice: item.costPrice?.toFixed(2) ?? null,
      imageUrl: dishImageSrc({ id: item.id, imageUrl, updatedAt }),
      hasOrderHistory: orderItems.length > 0,
      isRecipeTracked: inventoryCatalog.dishes.has(item.id) && resolveDish(inventoryCatalog, item.id).size > 0,
      groupIds: modifierGroups.map(({ groupId }) => groupId),
      variants: variants.map((variant) => ({
        ...variant, price: variant.price.toFixed(2), costPrice: variant.costPrice?.toFixed(2) ?? null,
        portionFactor: variant.portionFactor.toString(),
      })),
      recipes: recipes.map(({ inventoryItemId, quantityRequired }) => ({ inventoryItemId, quantityRequired: quantityRequired.toFixed(3) })),
    })),
  }));
}

export type AdminCategory = Awaited<ReturnType<typeof getAdminMenu>>[number];
export type AdminMenuItem = AdminCategory["items"][number];

export async function getAdminModifierGroups(restaurantId: string) {
  const groups = await prisma.modifierGroup.findMany({
    where: { restaurantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    include: {
      options: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }] },
      menuItems: {
        where: { menuItem: { restaurantId } },
        orderBy: [{ menuItem: { name: "asc" } }, { menuItemId: "asc" }],
        select: { menuItem: { select: { id: true, name: true } } },
      },
    },
  });
  return groups.map(({ options, menuItems, ...group }) => ({
    ...group,
    dishes: menuItems.map(({ menuItem }) => menuItem),
    options: options.map((option) => ({ ...option, priceDelta: option.priceDelta.toFixed(2) })),
  }));
}

export type AdminModifierGroup = Awaited<ReturnType<typeof getAdminModifierGroups>>[number];

async function setAvailability(db: Prisma.TransactionClient, restaurantId: string, id: string, enabled: boolean) {
  const dish = await db.menuItem.update({
    where: { id, restaurantId },
    data: { isAvailable: enabled }, select: { stockUnavailable: true },
  });
  return enabled && dish.stockUnavailable;
}

const stockTransaction = { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 10000, timeout: 20000 };

type ChoiceMutation = Extract<MenuMutation, {
  action: "saveVariant" | "deleteVariant" | "saveModifierGroup" | "saveModifierOption" | "attachModifierGroup" | "detachModifierGroup";
}>;

async function changeMenuChoices(restaurantId: string, input: ChoiceMutation) {
  try {
    return await prisma.$transaction(async (db) => {
      await lockRestaurantStock(db, restaurantId);
      const itemWhere = "menuItemId" in input ? { id: input.menuItemId, restaurantId } : undefined;
      const item = itemWhere && await db.menuItem.findUniqueOrThrow({
        where: itemWhere, select: { id: true, isVeg: true },
      });
      switch (input.action) {
        case "saveVariant": {
          const where = { menuItemId: input.menuItemId };
          const current = input.id && await db.menuItemVariant.findUniqueOrThrow({
            where: { ...where, id: input.id }, select: { isDefault: true },
          });
          const existingDefault = await db.menuItemVariant.findFirst({ where: { ...where, isDefault: true }, select: { id: true } });
          if (current && current.isDefault && !input.variant.isDefault) {
            throw new AdminMutationError("Set another size as the default before clearing this one.", 409);
          }
          const data = { ...input.variant, costPrice: input.variant.costPrice || null, isDefault: input.variant.isDefault || !existingDefault };
          if (data.isDefault && existingDefault && existingDefault.id !== input.id) {
            await db.menuItemVariant.update({ where: { ...where, id: existingDefault.id }, data: { isDefault: false } });
          }
          if (input.id) await db.menuItemVariant.update({ where: { ...where, id: input.id }, data });
          else await db.menuItemVariant.create({ data: { ...data, ...where } });
          await refreshInventoryAvailability(db, restaurantId, { dishIds: [input.menuItemId] });
          return "Size saved.";
        }
        case "deleteVariant": {
          const where = { menuItemId: input.menuItemId };
          const parents = await db.menuItemComponent.findMany({
            where: { componentMenuItemId: input.menuItemId, componentVariantId: input.id, menuItem: { restaurantId } },
            select: { menuItemId: true },
          });
          const { isDefault } = await db.menuItemVariant.delete({ where: { ...where, id: input.id }, select: { isDefault: true } });
          if (isDefault) {
            const next = await db.menuItemVariant.findFirst({
              where, orderBy: [{ isAvailable: "desc" }, { sortOrder: "asc" }, { id: "asc" }], select: { id: true },
            });
            if (next) await db.menuItemVariant.update({ where: { ...where, id: next.id }, data: { isDefault: true } });
          }
          await refreshInventoryAvailability(db, restaurantId, { dishIds: [input.menuItemId, ...parents.map(({ menuItemId }) => menuItemId)] });
          return "Size removed.";
        }
        case "saveModifierGroup": {
          if (input.id) {
            await db.modifierGroup.update({ where: { id: input.id, restaurantId }, data: input.group });
          } else {
            await db.modifierGroup.create({ data: { ...input.group, restaurantId } });
          }
          return "Modifier group saved.";
        }
        case "saveModifierOption": {
          const group = await db.modifierGroup.findUniqueOrThrow({
            where: { id: input.groupId, restaurantId },
            select: { menuItems: { where: { menuItem: { restaurantId, isVeg: true } }, take: 1, select: { menuItemId: true } } },
          });
          if (!input.option.isVeg && group.menuItems.length) {
            throw new AdminMutationError("Detach this group from vegetarian items before adding or saving a non-veg option.", 409);
          }
          if (input.id) {
            await db.modifierOption.update({ where: { id: input.id, groupId: input.groupId }, data: input.option });
          } else {
            await db.modifierOption.create({ data: { ...input.option, groupId: input.groupId } });
          }
          return "Modifier option saved.";
        }
        case "attachModifierGroup":
        case "detachModifierGroup": {
          const group = await db.modifierGroup.findUniqueOrThrow({
            where: { id: input.groupId, restaurantId, isArchived: input.action === "attachModifierGroup" ? false : undefined },
            select: { options: { where: { isVeg: false }, take: 1, select: { id: true } } },
          });
          const key = { menuItemId: input.menuItemId, groupId: input.groupId };
          if (input.action === "attachModifierGroup") {
            if (item?.isVeg && group.options.length) {
              throw new AdminMutationError("A group with non-veg options cannot be attached to a vegetarian item.", 409);
            }
            await db.menuItemModifierGroup.upsert({ where: { menuItemId_groupId: key }, create: key, update: {} });
            return "Modifier group attached.";
          }
          await db.menuItemModifierGroup.deleteMany({ where: key });
          return "Modifier group detached.";
        }
      }
    }, stockTransaction);
  } catch (cause) {
    if (isPrismaError(cause, "P2002")) throw new AdminMutationError("A size or option with that name already exists.", 409);
    throw cause;
  }
}

const hasOrderHistory = "Has order history. Archive it instead.";

async function comboParents(db: Prisma.TransactionClient, restaurantId: string, ids: string[]) {
  const rows = await db.menuItemComponent.findMany({
    where: { componentMenuItemId: { in: ids }, menuItem: { restaurantId } },
    select: { menuItemId: true },
  });
  return rows.map(({ menuItemId }) => menuItemId);
}

async function deleteMenuItem(restaurantId: string, id: string) {
  const where = { id, restaurantId };
  const item = await prisma.menuItem.findUniqueOrThrow({
    where, select: { orderItems: { take: 1, select: { id: true } } },
  });
  if (item.orderItems.length) throw new AdminMutationError(hasOrderHistory, 409);
  const eligible = { ...where, orderItems: { none: {} } };
  try {
    await prisma.$transaction(async (db) => {
      await lockRestaurantStock(db, restaurantId);
      const parents = await comboParents(db, restaurantId, [id]);
      await db.recipe.deleteMany({ where: { menuItem: eligible } });
      await db.menuItem.delete({ where: eligible });
      await refreshInventoryAvailability(db, restaurantId, { dishIds: parents });
    }, { maxWait: 5000, timeout: 10000 });
    return "Menu item deleted.";
  } catch (cause) {
    if (isPrismaError(cause, "P2003") || isPrismaError(cause, "P2025")) {
      throw new AdminMutationError("This item could not be deleted. Refresh to check its order history.", 409);
    }
    throw cause;
  }
}

async function deleteMenuCategory(restaurantId: string, id: string, confirmedItemIds?: string[]) {
  const where = { id, restaurantId };
  const category = await prisma.category.findUniqueOrThrow({
    where, select: { menuItems: { select: { id: true, orderItems: { take: 1, select: { id: true } } } } },
  });
  if (category.menuItems.some(({ orderItems }) => orderItems.length)) {
    throw new AdminMutationError(hasOrderHistory, 409);
  }
  if (category.menuItems.length && !confirmedItemIds) {
    throw new AdminMutationError("This category contains items. Confirm deletion of the category and its items.", 409);
  }
  if (confirmedItemIds) {
    const confirmed = new Set(confirmedItemIds);
    if (category.menuItems.length !== confirmed.size || category.menuItems.some((item) => !confirmed.has(item.id))) {
      throw new AdminMutationError("The category's items changed. Refresh and review the items before deleting.", 409);
    }
  }
  const emptyCategory = { ...where, menuItems: { none: {} } };
  try {
    if (category.menuItems.length) {
      const eligible = { restaurantId, categoryId: id, id: { in: category.menuItems.map((item) => item.id) }, orderItems: { none: {} } };
      await prisma.$transaction(async (db) => {
        await lockRestaurantStock(db, restaurantId);
        const parents = await comboParents(db, restaurantId, eligible.id.in);
        await db.recipe.deleteMany({ where: { menuItem: eligible } });
        await db.menuItem.deleteMany({ where: eligible });
        await db.category.delete({ where: emptyCategory });
        await refreshInventoryAvailability(db, restaurantId, { dishIds: parents });
      }, { maxWait: 5000, timeout: 10000 });
      return "Category and its items deleted.";
    }
    await prisma.category.delete({ where: emptyCategory });
    return "Category deleted.";
  } catch (cause) {
    if (isPrismaError(cause, "P2003") || isPrismaError(cause, "P2025")) {
      throw new AdminMutationError("This category or its items changed. Refresh and review the items before deleting.", 409);
    }
    throw cause;
  }
}

export async function updateAdminMenu(restaurantId: string, input: MenuMutation) {
  switch (input.action) {
    case "saveVariant":
    case "deleteVariant":
    case "saveModifierGroup":
    case "saveModifierOption":
    case "attachModifierGroup":
    case "detachModifierGroup":
      return changeMenuChoices(restaurantId, input);
    case "archiveModifierGroup":
    case "restoreModifierGroup": {
      const isArchived = input.action === "archiveModifierGroup";
      await prisma.modifierGroup.update({ where: { id: input.id, restaurantId }, data: { isArchived } });
      return isArchived ? "Modifier group archived." : "Modifier group restored.";
    }
    case "deleteModifierGroup":
      await prisma.modifierGroup.delete({ where: { id: input.id, restaurantId } });
      return "Modifier group deleted.";
    case "archiveModifierOption":
    case "restoreModifierOption": {
      const isArchived = input.action === "archiveModifierOption";
      await prisma.modifierOption.update({
        where: { id: input.id, groupId: input.groupId, group: { restaurantId } }, data: { isArchived },
      });
      return isArchived ? "Modifier option archived." : "Modifier option restored.";
    }
    case "deleteModifierOption":
      await prisma.modifierOption.delete({ where: { id: input.id, groupId: input.groupId, group: { restaurantId } } });
      return "Modifier option deleted.";
    case "createCategory":
      await prisma.category.create({ data: { restaurantId, ...input.category } });
      return "Category added.";
    case "updateCategory":
      await prisma.category.update({ where: { id: input.id, restaurantId }, data: input.category });
      return "Category updated.";
    case "deleteCategory":
      return deleteMenuCategory(restaurantId, input.id, input.itemIds);
    case "archiveCategory":
      await prisma.category.update({ where: { id: input.id, restaurantId }, data: { isArchived: true } });
      return "Category archived.";
    case "restoreCategory":
      await prisma.category.update({ where: { id: input.id, restaurantId }, data: { isArchived: false } });
      return "Category restored.";
    case "restoreItem":
      await prisma.menuItem.update({ where: { id: input.id, restaurantId }, data: { isArchived: false } });
      return "Item restored.";
    case "archiveItem":
      await prisma.menuItem.update({ where: { id: input.id, restaurantId }, data: { isArchived: true } });
      return "Item archived.";
    case "setItemImage":
      await prisma.menuItem.update({ where: { id: input.id, restaurantId }, data: { imageUrl: input.imageUrl || null } });
      return input.imageUrl ? "Dish image saved." : "Dish image removed.";
    case "createItem":
    case "updateItem": {
      const { categoryId, costPrice, imageUrl, isAvailable, recipes, badge, ...item } = input.item;
      const data = { ...item, categoryId, costPrice: costPrice || null, imageUrl: imageUrl === "" ? null : imageUrl, badge: badge === undefined ? undefined : badge || null };
      try {
        return await prisma.$transaction(async (db) => {
          await lockRestaurantStock(db, restaurantId);
          const category = await db.category.findUnique({
            where: { restaurantId_id: { restaurantId, id: categoryId } },
            select: { id: true, isArchived: true },
          });
          if (!category) throw new AdminMutationError("This category does not belong to your restaurant.", 403);
          if (category.isArchived) throw new AdminMutationError("Restore the category before adding or moving items into it.", 409);

          if (input.action === "updateItem" && item.isVeg) {
            const nonVeg = await db.menuItemModifierGroup.findFirst({
              where: { menuItemId: input.id, menuItem: { restaurantId },
                group: { restaurantId, options: { some: { isVeg: false } } } },
              select: { groupId: true },
            });
            if (nonVeg) throw new AdminMutationError("Detach groups with non-veg options before making this item vegetarian.", 409);
          }

          const menuItem = input.action === "createItem"
            ? await db.menuItem.create({ data: { ...data, restaurantId }, select: { id: true } })
            : await db.menuItem.update({ where: { id: input.id, restaurantId }, data, select: { id: true } });
          if (recipes) {
            const ingredients = recipes.map(({ inventoryItemId }) => inventoryItemId);
            const count = await db.inventoryItem.count({ where: { restaurantId, id: { in: ingredients } } });
            if (count !== ingredients.length) {
              throw new AdminMutationError("One or more ingredients are outside your restaurant or no longer exist.", 403);
            }
            const recipeWhere = { menuItemId: menuItem.id, menuItem: { restaurantId } };
            const previous = await db.recipe.findMany({
              where: recipeWhere,
              select: { id: true, inventoryItemId: true, quantityRequired: true },
            });
            const byIngredient = new Map(previous.map((recipe) => [recipe.inventoryItemId, recipe]));
            await db.recipe.deleteMany({ where: { ...recipeWhere, inventoryItemId: { notIn: ingredients } } });
            for (const recipe of recipes) {
              const existing = byIngredient.get(recipe.inventoryItemId);
              if (!existing) await db.recipe.create({ data: { ...recipe, menuItemId: menuItem.id } });
              else if (!existing.quantityRequired.equals(recipe.quantityRequired)) {
                await db.recipe.update({ where: { id: existing.id, ...recipeWhere }, data: { quantityRequired: recipe.quantityRequired } });
              }
            }
          }
          await setAvailability(db, restaurantId, menuItem.id, isAvailable);
          await refreshInventoryAvailability(db, restaurantId, { dishIds: [menuItem.id] });
          return input.action === "createItem" ? "Menu item added." : "Menu item updated.";
        }, stockTransaction);
      } catch (cause) {
        if (isPrismaError(cause, "P2003")) throw new AdminMutationError("This category is no longer available.", 409);
        throw cause;
      }
    }
    case "deleteItem":
      return deleteMenuItem(restaurantId, input.id);
    case "setAvailability": {
      const stockUnavailable = await prisma.$transaction(async (db) => {
        await lockRestaurantStock(db, restaurantId);
        return setAvailability(db, restaurantId, input.id, input.isAvailable);
      }, stockTransaction);
      if (stockUnavailable) return "Item will become available when all ingredients are in stock.";
      return input.isAvailable ? "Item marked available." : "Item marked unavailable.";
    }
  }
}
