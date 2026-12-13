import "server-only";
import { Prisma, StockMovementType } from "@/generated/prisma/client";
import { AdminMutationError, isPrismaError } from "@/lib/admin-mutation";
import { prisma } from "@/lib/prisma";
import { lockRestaurantStock, setInventoryQuantities } from "@/services/inventory-stock.service";
import type { InventoryMutation } from "@/validations/inventory";

const latestFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.StockMovementOrderByWithRelationInput[];
const movementPageSize = 25;
const maxQuantity = new Prisma.Decimal("999999999.999");
// The existing history screen only renders types used by the current stock workflow.
const historyTypes = [StockMovementType.RESTOCK, StockMovementType.ORDER_DEDUCTION, StockMovementType.MANUAL_ADJUSTMENT] as const;
type HistoryMovementType = typeof historyTypes[number];

function isHistoryType(type: StockMovementType): type is HistoryMovementType {
  return historyTypes.some((value) => value === type);
}

export async function getInventoryOptions(restaurantId: string) {
  return prisma.inventoryItem.findMany({
    where: { restaurantId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, unit: true },
  });
}

export type InventoryOption = Awaited<ReturnType<typeof getInventoryOptions>>[number];

export async function getAdminInventory(restaurantId: string) {
  const items = await prisma.inventoryItem.findMany({
    where: { restaurantId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, unit: true, quantity: true, lowStockThreshold: true },
  });
  return items.map(({ quantity, lowStockThreshold, ...item }) => ({
    ...item,
    quantity: quantity.toFixed(3),
    lowStockThreshold: lowStockThreshold.toFixed(3),
    status: quantity.lte(0) ? "OUT" as const : quantity.lte(lowStockThreshold) ? "LOW" as const : "OK" as const,
  }));
}

export type AdminInventoryItem = Awaited<ReturnType<typeof getAdminInventory>>[number];

export function countLowStock(restaurantId: string) {
  return prisma.inventoryItem.count({
    where: {
      restaurantId,
      OR: [{ quantity: { lte: 0 } }, { quantity: { lte: prisma.inventoryItem.fields.lowStockThreshold } }],
    },
  });
}

export async function getStockMovements(restaurantId: string, itemId: string, before: string | null) {
  const item = await prisma.inventoryItem.findUnique({
    where: { id: itemId, restaurantId },
    select: { id: true },
  });
  if (!item) return null;

  const where = { inventoryItemId: itemId, inventoryItem: { restaurantId }, type: { in: [...historyTypes] } };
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
      id: true, type: true, quantityChange: true, reason: true, orderItemId: true, createdAt: true,
    },
  });
  const page = rows.slice(0, movementPageSize);
  return {
    movements: page.flatMap(({ type, quantityChange, createdAt, ...row }) => isHistoryType(type) ? [{
      ...row, type, quantityChange: quantityChange.toFixed(3), createdAt: createdAt.toISOString(),
    }] : []),
    nextCursor: rows.length > movementPageSize ? page.at(-1)?.id ?? null : null,
  };
}

export type StockMovementPage = NonNullable<Awaited<ReturnType<typeof getStockMovements>>>;

export async function updateAdminInventory(restaurantId: string, input: InventoryMutation) {
  if (input.action === "update") {
    await prisma.inventoryItem.update({ where: { id: input.id, restaurantId }, data: input.item });
    return "Inventory item updated.";
  }
  try {
    return await prisma.$transaction(async (db) => {
      await lockRestaurantStock(db, restaurantId);
      if (input.action === "create") {
        const { id, quantity } = await db.inventoryItem.create({
          data: { restaurantId, ...input.item },
          select: { id: true, quantity: true },
        });
        if (quantity.gt(0)) {
          await db.stockMovement.create({
            data: { inventoryItemId: id, type: StockMovementType.MANUAL_ADJUSTMENT, quantityChange: quantity, reason: "Opening balance" },
          });
        }
        return "Inventory item added.";
      }
      const where = { id: input.id, restaurantId };
      if (input.action === "delete") {
        const result = await db.inventoryItem.deleteMany({ where: { ...where, recipes: { none: {} } } });
        if (!result.count) {
          const item = await db.inventoryItem.findUnique({ where, select: { id: true } });
          if (!item) throw new AdminMutationError("Inventory item not found in your restaurant.", 404);
          throw new AdminMutationError("Remove this ingredient from its recipes before deleting it.", 409);
        }
        return "Inventory item deleted.";
      }

      const item = await db.inventoryItem.findUnique({ where, select: { id: true, quantity: true } });
      if (!item) throw new AdminMutationError("Inventory item not found in your restaurant.", 404);
      const change = new Prisma.Decimal(input.quantity);
      const quantity = item.quantity.plus(change);
      if (quantity.lt(0)) throw new AdminMutationError("This adjustment would make stock negative.", 409);
      if (quantity.gt(maxQuantity)) throw new AdminMutationError("The new stock balance exceeds the supported maximum.", 409);

      const restock = input.action === "restock";
      await setInventoryQuantities(db, restaurantId, new Map([[item.id, quantity]]));
      await db.stockMovement.create({
        data: {
          inventoryItemId: item.id, quantityChange: change,
          type: restock ? StockMovementType.RESTOCK : StockMovementType.MANUAL_ADJUSTMENT,
          reason: input.action === "adjust" ? input.reason : null,
        },
      });
      return restock ? "Stock added." : "Stock adjusted.";
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 10000, timeout: 20000 });
  } catch (cause) {
    if (input.action === "delete" && isPrismaError(cause, "P2003")) {
      throw new AdminMutationError("Remove this ingredient from its recipes before deleting it.", 409);
    }
    throw cause;
  }
}
