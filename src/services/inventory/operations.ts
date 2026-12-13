import { Prisma } from "@/generated/prisma/client";
import { AdminMutationError } from "@/lib/admin-mutation";
import { prisma } from "@/lib/prisma";
import type { InventoryOperation } from "@/validations/inventory";
import { refreshInventoryAvailability } from "./availability";
import { lockRestaurantStock } from "./order-stock";
import { maxQuantity, zero } from "./units";

export function weightedUnitCost(onHand: Prisma.Decimal, oldCost: Prisma.Decimal, incoming: Prisma.Decimal, incomingCost: Prisma.Decimal) {
  return (onHand.lte(0) ? incomingCost : onHand.times(oldCost).plus(incoming.times(incomingCost)).div(onHand.plus(incoming)))
    .toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP);
}

export function requiresStockCountNote(onHand: Prisma.Decimal, counted: Prisma.Decimal) {
  return counted.minus(onHand).abs().gt(onHand.abs().times("0.1"));
}

export async function inventoryOperation(restaurantId: string, input: InventoryOperation, createdById?: string) {
  return prisma.$transaction(async (db) => {
    await lockRestaurantStock(db, restaurantId);
    const lines = "lines" in input ? input.lines : [input];
    const stocks = await db.inventoryItem.findMany({ where: { restaurantId, id: { in: lines.map(({ id }) => id) } } });
    const items = new Map(stocks.map((stock) => [stock.id, stock]));
    const planned = lines.map((line) => {
      const stock = items.get(line.id);
      if (!stock) throw new AdminMutationError("Ingredient not found in this restaurant.", 404);
      if (line.quantity.unit !== stock.unit) throw new AdminMutationError(`Enter ${stock.name} in units compatible with ${stock.unit}.`, 400);
      const amount = new Prisma.Decimal(line.quantity.quantity);
      let change = amount;
      const update = {
        unitCost: stock.unitCost, supplierName: stock.supplierName, lastRestockedAt: stock.lastRestockedAt,
        needsStockCount: stock.needsStockCount,
      };
      const movement: Prisma.StockMovementCreateManyInput = {
        inventoryItemId: stock.id, type: "MANUAL_ADJUSTMENT", quantityChange: amount, unitCost: stock.unitCost, createdById,
      };
      switch (input.action) {
        case "purchase": {
          const receipt = input.lines.find(({ id }) => id === line.id)!;
          const inputCost = receipt.unitCost === undefined ? new Prisma.Decimal(receipt.totalCost!).div(amount)
            : new Prisma.Decimal(receipt.unitCost).div(receipt.quantity.unitsPerInputUnit);
          const cost = inputCost.toDecimalPlaces(6, Prisma.Decimal.ROUND_HALF_UP);
          if (cost.gte("10000000000")) throw new AdminMutationError("Purchase cost per base unit exceeds the supported limit.", 400);
          const date = new Date(`${input.invoiceDate}T00:00:00.000Z`);
          Object.assign(update, {
            unitCost: weightedUnitCost(stock.quantity, stock.unitCost, amount, cost),
            supplierName: input.supplier,
            lastRestockedAt: !stock.lastRestockedAt || date > stock.lastRestockedAt ? date : stock.lastRestockedAt,
          });
          Object.assign(movement, {
            type: "RESTOCK", unitCost: cost, supplierName: input.supplier, invoiceNumber: input.invoiceNumber, invoiceDate: date,
          });
          break;
        }
        case "count": {
          const note = input.lines.find(({ id }) => id === line.id)?.note;
          if (requiresStockCountNote(stock.quantity, amount) && !note) {
            throw new AdminMutationError(`A stock count note is required for ${stock.name} because the variance exceeds 10%.`, 400);
          }
          update.needsStockCount = false;
          change = amount.minus(stock.quantity);
          Object.assign(movement, { type: "STOCK_COUNT", reason: note });
          break;
        }
        case "wastage":
          change = amount.negated();
          Object.assign(movement, { type: "WASTAGE",
            reason: input.note ? `${input.reason}. ${input.note}` : input.reason });
          break;
        case "adjustment":
          movement.reason = input.reason;
          break;
      }
      const balance = stock.quantity.plus(change);
      if (balance.lt(zero) || balance.gt(maxQuantity)) throw new AdminMutationError(`Stock balance for ${stock.name} is outside the supported range.`, 409);
      return { id: stock.id, expected: stock.quantity, update: { ...update, quantity: balance },
        movement: { ...movement, quantityChange: change, balanceAfter: balance } };
    });
    for (let index = 0; index < planned.length; index += 20) {
      const batch = planned.slice(index, index + 20);
      const values = batch.map(({ id, expected, update }) => Prisma.sql`
        (${id}::text, ${expected}::numeric, ${update.quantity}::numeric, ${update.unitCost}::numeric,
         ${update.supplierName}::text, ${update.lastRestockedAt}::timestamptz, ${update.needsStockCount}::boolean)
      `);
      const updated = await db.$executeRaw`
        UPDATE "InventoryItem" item SET
          quantity = change.quantity, "unitCost" = change.cost, "supplierName" = change.supplier,
          "lastRestockedAt" = change.restocked AT TIME ZONE 'UTC', "needsStockCount" = change.needs_count,
          "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
        FROM (VALUES ${Prisma.join(values)}) AS change(id, expected, quantity, cost, supplier, restocked, needs_count)
        WHERE item.id = change.id AND item."restaurantId" = ${restaurantId} AND item.quantity = change.expected
      `;
      if (updated !== batch.length) throw new AdminMutationError("Stock changed during the update. Try again.", 409);
      await db.stockMovement.createMany({ data: batch.map(({ movement }) => movement) });
    }
    await refreshInventoryAvailability(db, restaurantId, { ingredientIds: planned.map(({ id }) => id) });
    return "Inventory movements recorded.";
  }, { maxWait: 5000, timeout: 10000 });
}
