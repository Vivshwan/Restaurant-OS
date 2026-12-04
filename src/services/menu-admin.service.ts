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
      id: true, name: true, sortOrder: true,
      menuItems: {
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: {
          id: true, categoryId: true, name: true, description: true, price: true,
          costPrice: true, isVeg: true, isAvailable: true, stockUnavailable: true, imageUrl: true,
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
    items: menuItems.map(({ recipes, ...item }) => ({
      ...item, price: item.price.toFixed(2), costPrice: item.costPrice?.toFixed(2) ?? null,
      recipes: recipes.map(({ inventoryItemId, quantityRequired }) => ({ inventoryItemId, quantityRequired: quantityRequired.toFixed(3) })),
    })),
  }));
}

export type AdminCategory = Awaited<ReturnType<typeof getAdminMenu>>[number];
export type AdminMenuItem = AdminCategory["items"][number];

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

export async function updateAdminMenu(restaurantId: string, input: MenuMutation) {
  switch (input.action) {
    case "createCategory":
      await prisma.category.create({ data: { restaurantId, ...input.category } });
      return "Category added.";
    case "updateCategory":
      await prisma.category.update({ where: { id: input.id, restaurantId }, data: input.category });
      return "Category updated.";
    case "deleteCategory":
      try {
        await prisma.category.delete({ where: { id: input.id, restaurantId } });
      } catch (cause) {
        if (isPrismaError(cause, "P2003")) {
          throw new AdminMutationError("Move or delete the items in this category before deleting it.", 409);
        }
        throw cause;
      }
      return "Category deleted.";
    case "createItem":
    case "updateItem": {
      const { categoryId, costPrice, imageUrl, isAvailable, recipes, ...item } = input.item;
      const data = { ...item, categoryId, costPrice: costPrice || null, imageUrl: imageUrl || null };
      try {
        return await prisma.$transaction(async (db) => {
          await lockRestaurantStock(db, restaurantId);
          const category = await db.category.findUnique({
            where: { restaurantId_id: { restaurantId, id: categoryId } },
            select: { id: true },
          });
          if (!category) throw new AdminMutationError("This category does not belong to your restaurant.", 403);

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
        await prisma.$transaction(async (db) => {
          await lockRestaurantStock(db, restaurantId);
          await db.menuItem.delete({ where: { id: input.id, restaurantId } });
        }, stockTransaction);
      } catch (cause) {
        if (isPrismaError(cause, "P2003")) {
          throw new AdminMutationError("This item is linked to orders or recipes. Mark it unavailable to remove it from ordering.", 409);
        }
        throw cause;
      }
      return "Menu item deleted.";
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
