import { Prisma } from "@/generated/prisma/client";
import { refreshInventoryAvailability } from "./availability";
import { loadInventoryCatalog, perPortionConsumption, serializeConsumption, type Consumption } from "./consumption";
import { maxQuantity, roundQuantity, zero } from "./units";

export type StockAction = "RESTORE" | "WASTE";

export async function lockRestaurantStock(db: Prisma.TransactionClient, restaurantId: string) {
  await db.$queryRaw`SELECT id FROM "Restaurant" WHERE id = ${restaurantId} FOR NO KEY UPDATE`;
}

type BalanceChange = { id: string; before: Prisma.Decimal; after: Prisma.Decimal; needsStockCount: boolean };

async function applyBalanceChanges(db: Prisma.TransactionClient, restaurantId: string, changes: BalanceChange[]) {
  for (let index = 0; index < changes.length; index += 25) {
    const batch = changes.slice(index, index + 25);
    const values = batch.map(({ id, before, after, needsStockCount }) => Prisma.sql
      `(${id}::text, ${before}::numeric, ${after.minus(before)}::numeric, ${needsStockCount}::boolean)`);
    const updated = await db.$executeRaw`
      UPDATE "InventoryItem" AS stock
      SET quantity = stock.quantity + change.delta,
          "needsStockCount" = stock."needsStockCount" OR change.shortfall,
          "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
      FROM (VALUES ${Prisma.join(values)}) AS change(id, expected, delta, shortfall)
      WHERE stock.id = change.id AND stock."restaurantId" = ${restaurantId}
        AND stock.quantity = change.expected AND stock.quantity + change.delta >= 0
    `;
    if (updated !== batch.length) throw new Error("An ingredient balance changed during the stock update.");
  }
}

// The caller holds the table and restaurant locks and commits the order, claim and ledger together.
export async function deductOrderStock(db: Prisma.TransactionClient, restaurantId: string, orderId: string, itemIds?: string[], createdById?: string) {
  const lines = await db.orderItem.findMany({
    where: { orderId, order: { restaurantId }, menuItem: { restaurantId }, id: itemIds ? { in: itemIds } : undefined },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, menuItemId: true, quantity: true, variantId: true, portionFactor: true, selectedOptions: true,
      inventorySnapshot: true, stockDeducted: true, stockDeductedQuantity: true },
  });
  const pending = lines.filter((line) => line.stockDeductedQuantity < line.quantity &&
    !(line.stockDeducted && line.stockDeductedQuantity === 0));
  if (!pending.length) return;
  const catalog = pending.some((line) => line.inventorySnapshot === null) ? await loadInventoryCatalog(db, restaurantId) : undefined;
  const planned = pending.map((line) => {
    const portion = perPortionConsumption(line, catalog);
    const consumption: Consumption = new Map();
    for (const [id, quantity] of portion) {
      const change = roundQuantity(quantity.times(line.quantity))
        .minus(roundQuantity(quantity.times(line.stockDeductedQuantity)));
      if (change.gt(0)) consumption.set(id, change);
    }
    return { line, consumption, snapshot: line.inventorySnapshot === null ? serializeConsumption(portion) : undefined };
  });
  const ingredientIds = [...new Set(planned.flatMap(({ consumption }) => [...consumption.keys()]))];
  const stocks = await db.inventoryItem.findMany({
    where: { id: { in: ingredientIds }, restaurantId },
    select: { id: true, quantity: true, unitCost: true },
  });
  const byId = new Map(stocks.map((stock) => [stock.id, stock]));
  const movements: Prisma.StockMovementCreateManyInput[] = [];
  const changes = new Map<string, BalanceChange>();
  const groups = new Map<string, typeof planned>();
  for (const entry of planned) {
    const key = JSON.stringify([entry.line.stockDeductedQuantity, entry.line.quantity, entry.snapshot]);
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const { line, snapshot } = group[0];
    const claimed = await db.orderItem.updateMany({
      where: { id: { in: group.map((entry) => entry.line.id) }, orderId, order: { restaurantId },
        quantity: line.quantity, stockDeductedQuantity: line.stockDeductedQuantity },
      data: { stockDeductedQuantity: line.quantity, stockDeducted: true, inventorySnapshot: snapshot },
    });
    if (claimed.count !== group.length) throw new Error("An order quantity changed during stock deduction. Try again.");
  }
  for (const { line, consumption } of planned) {
    for (const [id, requested] of consumption) {
      const stock = byId.get(id);
      if (!stock) throw new Error("An ingredient in the order snapshot no longer exists.");
      const used = Prisma.Decimal.min(requested, Prisma.Decimal.max(zero, stock.quantity));
      const shortfall = requested.minus(used);
      const previous = changes.get(id);
      const balance = stock.quantity.minus(used);
      changes.set(id, { id, before: previous?.before ?? stock.quantity, after: balance,
        needsStockCount: !!previous?.needsStockCount || shortfall.gt(0) });
      stock.quantity = balance;
      movements.push({ inventoryItemId: id, inventoryOrderItemId: line.id, type: "ORDER_DEDUCTION",
        quantityChange: used.negated(), balanceAfter: balance, unitCost: stock.unitCost, shortfall, createdById });
    }
  }
  await applyBalanceChanges(db, restaurantId, [...changes.values()]);
  for (let index = 0; index < movements.length; index += 100) {
    await db.stockMovement.createMany({ data: movements.slice(index, index + 100) });
  }
  await refreshInventoryAvailability(db, restaurantId, { ingredientIds: [...changes.keys()] }, catalog);
}

export async function cancelOrderStock(db: Prisma.TransactionClient, restaurantId: string, orderId: string, action: StockAction, createdById?: string) {
  const orderItem = { orderId, order: { restaurantId } };
  const original = await db.stockMovement.findMany({
    where: { type: "ORDER_DEDUCTION", quantityChange: action === "RESTORE" ? { lt: 0 } : undefined, inventoryItem: { restaurantId },
      OR: [{ inventoryOrderItem: orderItem }, { orderItem }] },
    select: { inventoryItemId: true, inventoryOrderItemId: true, orderItemId: true, quantityChange: true, unitCost: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  if (!original.length) return;
  const rows: Prisma.StockMovementCreateManyInput[] = [];
  const affected = [...new Set(original.map(({ inventoryItemId }) => inventoryItemId))];
  const byId = new Map((await db.inventoryItem.findMany({
    where: { id: { in: affected }, restaurantId }, select: { id: true, quantity: true, unitCost: true },
  })).map((stock) => [stock.id, stock]));
  const changes = new Map<string, BalanceChange>();
  for (const movement of original) {
    const id = movement.inventoryItemId;
    const restored = action === "RESTORE" ? movement.quantityChange.negated() : zero;
    const stock = byId.get(id);
    if (!stock) throw new Error("An ingredient in the order ledger no longer exists.");
    const balanceAfter = stock.quantity.plus(restored);
    if (balanceAfter.gt(maxQuantity)) throw new Error("Restoring this order would exceed the ingredient stock limit.");
    if (restored.gt(0)) {
      changes.set(id, { id, before: changes.get(id)?.before ?? stock.quantity, after: balanceAfter, needsStockCount: false });
      stock.quantity = balanceAfter;
    }
    rows.push({ inventoryItemId: id, inventoryOrderItemId: movement.inventoryOrderItemId ?? movement.orderItemId,
      type: action === "RESTORE" ? "CANCEL_RESTORE" : "WASTAGE",
      quantityChange: restored, balanceAfter, unitCost: movement.unitCost ?? stock.unitCost,
      reason: action === "WASTE" ? "Cancelled after preparation" : "Cancelled order restored", createdById });
  }
  await applyBalanceChanges(db, restaurantId, [...changes.values()]);
  for (let index = 0; index < rows.length; index += 100) {
    await db.stockMovement.createMany({ data: rows.slice(index, index + 100) });
  }
  await refreshInventoryAvailability(db, restaurantId, { ingredientIds: affected });
}
