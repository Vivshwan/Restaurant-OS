import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { AdminMutationError, isPrismaError } from "@/lib/admin-mutation";
import { prisma } from "@/lib/prisma";
import { depletedIngredient, lockRestaurantStock } from "@/services/inventory-stock.service";
import type { MenuMutation } from "@/validations/menu";

export async function getAdminMenu(restaurantId: string) {
  const categories = await prisma.category.findMany({
    where: { restaurantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    select: {
      id: true, name: true, sortOrder: true, isArchived: true,
      menuItems: {
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true, categoryId: true, name: true, description: true, price: true,
          costPrice: true, isVeg: true, isAvailable: true, stockUnavailable: true, imageUrl: true, badge: true, isArchived: true,
          orderItems: { where: { order: { restaurantId } }, take: 1, select: { id: true } },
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
  });

  return categories.map(({ menuItems, ...category }) => ({
    ...category,
    hasOrderHistory: menuItems.some(({ orderItems }) => orderItems.length > 0),
    items: menuItems.map(({ recipes, orderItems, variants, modifierGroups, ...item }) => ({
      ...item, price: item.price.toFixed(2), costPrice: item.costPrice?.toFixed(2) ?? null,
      hasOrderHistory: orderItems.length > 0,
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
    include: { options: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }] } },
  });
  return groups.map(({ options, ...group }) => ({
    ...group, options: options.map((option) => ({ ...option, priceDelta: option.priceDelta.toFixed(2) })),
  }));
}

export type AdminModifierGroup = Awaited<ReturnType<typeof getAdminModifierGroups>>[number];

async function setAvailability(db: Prisma.TransactionClient, restaurantId: string, id: string, enabled: boolean) {
  const stockUnavailable = enabled && !!(await db.recipe.findFirst({
    where: { menuItemId: id, menuItem: { restaurantId }, ...depletedIngredient(restaurantId) },
    select: { id: true },
  }));
  await db.menuItem.update({
    where: { id, restaurantId },
    data: { isAvailable: enabled && !stockUnavailable, stockUnavailable },
  });
  return stockUnavailable;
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
          return "Size saved.";
        }
        case "deleteVariant": {
          const where = { menuItemId: input.menuItemId };
          const { isDefault } = await db.menuItemVariant.delete({ where: { ...where, id: input.id }, select: { isDefault: true } });
          if (isDefault) {
            const next = await db.menuItemVariant.findFirst({
              where, orderBy: [{ isAvailable: "desc" }, { sortOrder: "asc" }, { id: "asc" }], select: { id: true },
            });
            if (next) await db.menuItemVariant.update({ where: { ...where, id: next.id }, data: { isDefault: true } });
          }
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
            where: { id: input.groupId, restaurantId },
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

export async function updateAdminMenu(restaurantId: string, input: MenuMutation) {
  switch (input.action) {
    case "saveVariant":
    case "deleteVariant":
    case "saveModifierGroup":
    case "saveModifierOption":
    case "attachModifierGroup":
    case "detachModifierGroup":
      return changeMenuChoices(restaurantId, input);
    case "createCategory":
      await prisma.category.create({ data: { restaurantId, ...input.category } });
      return "Category added.";
    case "updateCategory":
      await prisma.category.update({ where: { id: input.id, restaurantId }, data: input.category });
      return "Category updated.";
    case "deleteCategory":
      try {
        return await prisma.$transaction(async (db) => {
          await lockRestaurantStock(db, restaurantId);
          const where = { id: input.id, restaurantId };
          const sold = await db.orderItem.findFirst({
            where: { order: { restaurantId }, menuItem: { restaurantId, categoryId: input.id } },
            select: { id: true },
          });
          if (sold) {
            await db.category.update({ where, data: { isArchived: true } });
            return "Category archived.";
          }
          await db.category.delete({ where });
          return "Category deleted.";
        }, stockTransaction);
      } catch (cause) {
        if (isPrismaError(cause, "P2003")) {
          throw new AdminMutationError("Move or delete the items in this category before deleting it.", 409);
        }
        throw cause;
      }
    case "restoreCategory":
      await prisma.category.update({ where: { id: input.id, restaurantId }, data: { isArchived: false } });
      return "Category restored.";
    case "restoreItem":
      await prisma.menuItem.update({ where: { id: input.id, restaurantId }, data: { isArchived: false } });
      return "Item restored.";
    case "createItem":
    case "updateItem": {
      const { categoryId, costPrice, imageUrl, isAvailable, recipes, badge, ...item } = input.item;
      const data = { ...item, categoryId, costPrice: costPrice || null, imageUrl: imageUrl || null, badge: badge === undefined ? undefined : badge || null };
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
          return input.action === "createItem" ? "Menu item added." : "Menu item updated.";
        }, stockTransaction);
      } catch (cause) {
        if (isPrismaError(cause, "P2003")) throw new AdminMutationError("This category is no longer available.", 409);
        throw cause;
      }
    }
    case "deleteItem":
      try {
        return await prisma.$transaction(async (db) => {
          await lockRestaurantStock(db, restaurantId);
          const where = { id: input.id, restaurantId };
          const sold = await db.orderItem.findFirst({
            where: { order: { restaurantId }, menuItem: where },
            select: { id: true },
          });
          if (sold) {
            await db.menuItem.update({ where, data: { isArchived: true } });
            return "Item archived.";
          }
          await db.menuItem.delete({ where });
          return "Menu item deleted.";
        }, stockTransaction);
      } catch (cause) {
        if (isPrismaError(cause, "P2003")) {
          throw new AdminMutationError("This item is linked to orders or recipes. Mark it unavailable to remove it from ordering.", 409);
        }
        throw cause;
      }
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
