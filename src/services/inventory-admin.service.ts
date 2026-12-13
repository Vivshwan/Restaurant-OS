import "server-only";
import { Prisma, StockMovementType } from "@/generated/prisma/client";
import { AdminMutationError, isPrismaError } from "@/lib/admin-mutation";
import { prisma } from "@/lib/prisma";
import { refreshInventoryAvailability } from "@/services/inventory/availability";
import { lockRestaurantStock } from "@/services/inventory/order-stock";
import { maxQuantity } from "@/services/inventory/units";
import type { InventoryMutation } from "@/validations/inventory";

const latestFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.StockMovementOrderByWithRelationInput[];
const movementPageSize = 25;
// The existing history screen only renders types used by the current stock workflow.
const historyTypes = [StockMovementType.RESTOCK, StockMovementType.ORDER_DEDUCTION, StockMovementType.MANUAL_ADJUSTMENT] as const;
type HistoryMovementType = typeof historyTypes[number];

function isHistoryType(type: StockMovementType): type is HistoryMovementType {
  return historyTypes.some((value) => value === type);
}

export async function getInventoryOptions(restaurantId: string) {
  return prisma.inventoryItem.findMany({
    where: { restaurantId, isActive: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, unit: true },
  });
}

export type InventoryOption = Awaited<ReturnType<typeof getInventoryOptions>>[number];

const deletableInventory = {
  recipes: { none: {} }, modifierIngredients: { none: {} },
  stockMovements: { every: { OR: [{ type: "RESTOCK", reason: "Opening stock" }, { type: "MANUAL_ADJUSTMENT", reason: "Opening balance" }] } },
} satisfies Prisma.InventoryItemWhereInput;

export async function getAdminInventory(restaurantId: string, includeDeleteEligibility = false) {
  const items = await prisma.inventoryItem.findMany({
    where: { restaurantId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, unit: true, quantity: true, lowStockThreshold: true, isActive: true, needsStockCount: true,
      category: true, unitCost: true, reorderQuantity: true, supplierName: true, notes: true, lastRestockedAt: true },
  });
  const deletable = new Set<string>();
  if (includeDeleteEligibility && items.length) {
    const candidates = await prisma.inventoryItem.findMany({
      where: { restaurantId, ...deletableInventory }, select: { id: true },
    });
    if (candidates.length) {
      const pending = await prisma.$queryRaw<{ ingredientId: string }[]>`
        SELECT DISTINCT ingredient.id AS "ingredientId" FROM "OrderItem" oi
        JOIN "Order" o ON o.id = oi."orderId"
        JOIN "InventoryItem" ingredient ON ingredient."restaurantId" = o."restaurantId"
          AND oi."inventorySnapshot" ? ingredient.id
        WHERE o."restaurantId" = ${restaurantId} AND o.status IN ('PLACED', 'PREPARING', 'SERVED')
          AND ingredient.id IN (${Prisma.join(candidates.map(({ id }) => id))})
      `;
      const inUse = new Set(pending.map(({ ingredientId }) => ingredientId));
      for (const { id } of candidates) if (!inUse.has(id)) deletable.add(id);
    }
  }
  return items.map(({ quantity, lowStockThreshold, unitCost, reorderQuantity, lastRestockedAt, ...item }) => ({
    ...item,
    quantity: quantity.toFixed(3),
    lowStockThreshold: lowStockThreshold.toFixed(3),
    unitCost: unitCost.toFixed(6), reorderQuantity: reorderQuantity?.toFixed(3) ?? null,
    lastRestockedAt: lastRestockedAt?.toISOString() ?? null,
    canDelete: deletable.has(item.id),
    status: quantity.lte(0) ? "OUT" as const : quantity.lte(lowStockThreshold) ? "LOW" as const : "OK" as const,
  }));
}

export type AdminInventoryItem = Awaited<ReturnType<typeof getAdminInventory>>[number];

export function countLowStock(restaurantId: string) {
  return prisma.inventoryItem.count({
    where: {
      restaurantId,
      isActive: true,
      OR: [{ quantity: { lte: 0 } }, { quantity: { lte: prisma.inventoryItem.fields.lowStockThreshold } }],
    },
  });
}

async function getMovementRows(restaurantId: string, itemId: string, before: string | null, legacyOnly: boolean) {
  const item = await prisma.inventoryItem.findUnique({
    where: { id: itemId, restaurantId },
    select: { id: true },
  });
  if (!item) return null;

  const where = { inventoryItemId: itemId, inventoryItem: { restaurantId },
    type: legacyOnly ? { in: [...historyTypes] } : undefined };
  if (before) {
    const cursor = await prisma.stockMovement.findFirst({ where: { ...where, id: before }, select: { id: true } });
    if (!cursor) return null;
  }
  const rows = await prisma.stockMovement.findMany({
    where,
    orderBy: latestFirst,
    cursor: before ? { id: before } : undefined,
    skip: before ? 1 : 0,
    take: movementPageSize + 1,
    select: {
      id: true, type: true, quantityChange: true, reason: true, orderItemId: true, inventoryOrderItemId: true,
      shortfall: true, balanceAfter: true, createdAt: true, unitCost: true, supplierName: true, invoiceNumber: true, invoiceDate: true,
    },
  });
  const page = rows.slice(0, movementPageSize);
  return {
    movements: page.map(({ quantityChange, createdAt, inventoryOrderItemId, shortfall, balanceAfter, unitCost, invoiceDate, ...row }) => ({
      ...row, orderItemId: inventoryOrderItemId ?? row.orderItemId, quantityChange: quantityChange.toFixed(3),
      shortfall: shortfall.toFixed(3), balanceAfter: balanceAfter?.toFixed(3) ?? null, createdAt: createdAt.toISOString(),
      unitCost: unitCost?.toFixed(6) ?? null, invoiceDate: invoiceDate?.toISOString().slice(0, 10) ?? null,
    })),
    nextCursor: rows.length > movementPageSize ? page.at(-1)?.id ?? null : null,
  };
}

export async function getStockMovements(restaurantId: string, itemId: string, before: string | null) {
  const page = await getMovementRows(restaurantId, itemId, before, true);
  return page && { ...page, movements: page.movements.flatMap(({ type, ...movement }) =>
    isHistoryType(type) ? [{ ...movement, type }] : []) };
}

export function getFullStockMovements(restaurantId: string, itemId: string, before: string | null) {
  return getMovementRows(restaurantId, itemId, before, false);
}

export type StockMovementPage = NonNullable<Awaited<ReturnType<typeof getStockMovements>>>;

export async function updateAdminInventory(restaurantId: string, input: InventoryMutation, createdById?: string) {
  try {
    return await prisma.$transaction(async (db) => {
      await lockRestaurantStock(db, restaurantId);
      if (input.action === "create") {
        const { id, quantity, unitCost } = await db.inventoryItem.create({
          data: { restaurantId, ...input.item, lastRestockedAt: Number(input.item.quantity) > 0 ? new Date() : null },
          select: { id: true, quantity: true, unitCost: true },
        });
        if (quantity.gt(0)) {
          await db.stockMovement.create({
            data: { inventoryItemId: id, type: "RESTOCK", quantityChange: quantity,
              reason: "Opening stock", balanceAfter: quantity, unitCost, createdById },
          });
        }
        return "Inventory item added.";
      }
      const where = { id: input.id, restaurantId };
      const item = await db.inventoryItem.findUnique({ where, select: { id: true, quantity: true, unit: true, unitCost: true } });
      if (!item) throw new AdminMutationError("Inventory item not found in your restaurant.", 404);
      if (input.action === "update") {
        if (item.unit !== input.item.unit) throw new AdminMutationError("The base unit of an existing ingredient cannot be changed.", 409);
        await db.inventoryItem.update({ where, data: input.item });
        return "Inventory item updated.";
      }
      if (input.action === "archive" || input.action === "restore") {
        await db.inventoryItem.update({ where, data: { isActive: input.action === "restore" } });
        return input.action === "archive" ? "Ingredient archived." : "Ingredient restored.";
      }
      if (input.action === "delete") {
        const [pending] = await db.$queryRaw<{ found: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId"
            WHERE o."restaurantId" = ${restaurantId} AND o.status IN ('PLACED', 'PREPARING', 'SERVED')
              AND oi."inventorySnapshot" ? ${item.id}
          ) AS found
        `;
        if (pending?.found) throw new AdminMutationError("An open order still uses this ingredient.", 409);
        const result = await db.inventoryItem.deleteMany({ where: { ...where, ...deletableInventory } });
        if (!result.count) {
          throw new AdminMutationError("This ingredient has recipe or option links, or stock history beyond its opening balance. Archive it instead.", 409);
        }
        return "Inventory item deleted.";
      }

      const change = new Prisma.Decimal(input.quantity);
      const quantity = item.quantity.plus(change);
      if (quantity.lt(0)) throw new AdminMutationError("This adjustment would make stock negative.", 409);
      if (quantity.gt(maxQuantity)) throw new AdminMutationError("The new stock balance exceeds the supported maximum.", 409);

      const restock = input.action === "restock";
      await db.inventoryItem.update({ where, data: { quantity, lastRestockedAt: restock ? new Date() : undefined } });
      await db.stockMovement.create({
        data: {
          inventoryItemId: item.id, quantityChange: change, balanceAfter: quantity, unitCost: item.unitCost, createdById,
          type: restock ? StockMovementType.RESTOCK : StockMovementType.MANUAL_ADJUSTMENT,
          reason: input.action === "adjust" ? input.reason : null,
        },
      });
      await refreshInventoryAvailability(db, restaurantId, { ingredientIds: [item.id] });
      return restock ? "Stock added." : "Stock adjusted.";
    }, { maxWait: 5000, timeout: 10000 });
  } catch (cause) {
    if (input.action === "delete" && isPrismaError(cause, "P2003")) {
      throw new AdminMutationError("Remove this ingredient from its recipes before deleting it.", 409);
    }
    throw cause;
  }
}
