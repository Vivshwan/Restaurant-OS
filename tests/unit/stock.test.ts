import { expect, test, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { deductOrderStock } from "@/services/inventory-stock.service";

function stockDatabase(balance: string, quantities: number[], portionFactor?: string) {
  const lines = quantities.map((quantity, index) => ({
    id: `line-${index}`, quantity, stockDeducted: false,
    portionFactor: portionFactor ? new Prisma.Decimal(portionFactor) : null,
    menuItem: { recipes: [{
      inventoryItemId: "flour",
      quantityRequired: new Prisma.Decimal("0.125"),
      inventoryItem: { quantity: new Prisma.Decimal(balance) },
    }] },
  }));
  const db = {
    orderItem: {
      findMany: vi.fn(async ({ where }: { where: { stockDeducted?: boolean } }) =>
        lines.filter(({ stockDeducted }) => where.stockDeducted === undefined || stockDeducted === where.stockDeducted)),
      updateMany: vi.fn(async ({ data }: { data: { stockDeducted: boolean } }) => {
        for (const line of lines) line.stockDeducted = data.stockDeducted;
      }),
    },
    inventoryItem: { update: vi.fn() },
    menuItem: { updateMany: vi.fn() },
    stockMovement: { createMany: vi.fn() },
  };
  return { db, client: db as unknown as Prisma.TransactionClient };
}

test("deducts the recipe quantity for every portion", async () => {
  const { db, client } = stockDatabase("1.000", [3]);
  await deductOrderStock(client, "restaurant", "order");

  const [{ data: { quantity } }] = db.inventoryItem.update.mock.calls[0];
  const [{ data: [movement] }] = db.stockMovement.createMany.mock.calls[0];
  expect(quantity.toFixed(3)).toBe("0.625");
  expect(movement.quantityChange.toFixed(3)).toBe("-0.375");
  expect(movement.reason).toBeNull();
});

test("uses the saved variant portion factor even when the catalog variant is gone", async () => {
  const { db, client } = stockDatabase("1.000", [2], "1.5");
  await deductOrderStock(client, "restaurant", "order");
  await deductOrderStock(client, "restaurant", "order");
  const [{ data: [movement] }] = db.stockMovement.createMany.mock.calls[0];
  expect(movement.quantityChange.toFixed(3)).toBe("-0.375");
  expect(db.stockMovement.createMany).toHaveBeenCalledTimes(1);
});

test("shares the remaining balance between lines, records shortages, and skips deducted lines on retry", async () => {
  const { db, client } = stockDatabase("0.500", [3, 2, 1]);

  await deductOrderStock(client, "restaurant", "order");
  await deductOrderStock(client, "restaurant", "order");

  expect(db.inventoryItem.update).toHaveBeenCalledTimes(1);
  expect(db.stockMovement.createMany).toHaveBeenCalledTimes(1);
  expect(db.orderItem.updateMany).toHaveBeenCalledTimes(1);
  const [{ data: { quantity } }] = db.inventoryItem.update.mock.calls[0];
  const [{ data }] = db.stockMovement.createMany.mock.calls[0] as [{ data: Prisma.StockMovementCreateManyInput[] }];
  expect(quantity.toFixed(3)).toBe("0.000");
  expect(data.map(({ quantityChange }) => new Prisma.Decimal(quantityChange.toString()).toFixed(3)))
    .toEqual(["-0.375", "-0.125", "0.000"]);
  expect(data[1].reason).toContain("Short by 0.125");
  expect(data[2].reason).toContain("Short by 0.125");
});
