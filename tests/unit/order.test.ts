import { expect, test, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { placeOrder } from "@/services/order.service";
import { orderSchema } from "@/validations/order";

const transaction = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: transaction } }));

const scope = { restaurantId: "restaurant", tableId: "table" };

function mockOrderDatabase(price: string, taxPercent: string, activeOrder: object | null = null) {
  const db = {
    $queryRaw: vi.fn(),
    table: { update: vi.fn().mockResolvedValue({ restaurant: { taxPercent: new Prisma.Decimal(taxPercent) } }) },
    menuItem: { findMany: vi.fn().mockResolvedValue([
      { id: "nachos", name: "Nachos", price: new Prisma.Decimal(price), isAvailable: true },
    ]) },
    order: {
      findFirst: vi.fn().mockResolvedValue(activeOrder),
      create: vi.fn().mockResolvedValue({ id: "new-order" }),
      update: vi.fn().mockResolvedValue({ id: "open-order" }),
    },
    orderItem: { createManyAndReturn: vi.fn().mockResolvedValue([{ id: "line" }]) },
  };
  transaction.mockImplementation((run: (client: typeof db) => unknown) => run(db));
  return db;
}

test("prices a new order from the restaurant menu and computes tax on the server", async () => {
  const db = mockOrderDatabase("8.50", "8.50");
  const input = orderSchema.parse({
    ...scope, subtotal: "0.01", tax: "0.00", total: "0.01",
    items: [{ menuItemId: "nachos", quantity: 3, unitPrice: "0.01" }],
  });

  await expect(placeOrder(input)).resolves.toEqual({ orderId: "new-order" });
  expect(db.menuItem.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { restaurantId: scope.restaurantId, id: { in: ["nachos"] } },
  }));
  const [{ data: charge }] = db.order.create.mock.calls[0];
  expect([charge.subtotal.toFixed(2), charge.tax.toFixed(2), charge.total.toFixed(2)]).toEqual(["25.50", "2.17", "27.67"]);
  const [{ data: [line] }] = db.orderItem.createManyAndReturn.mock.calls[0];
  expect(line.unitPrice.toFixed(2)).toBe("8.50");
});

test("keeps saved prices on an open bill and rounds a half-paise of tax up", async () => {
  const db = mockOrderDatabase("2.03", "10", {
    id: "open-order", status: "PLACED",
    items: [{ menuItemId: "nachos", quantity: 3, unitPrice: new Prisma.Decimal("2.01") }],
    payments: [],
  });
  await placeOrder({ ...scope, items: [{ menuItemId: "nachos", quantity: 4 }] });

  const [{ data: charge }] = db.order.update.mock.calls[0];
  expect([charge.subtotal.toFixed(2), charge.tax.toFixed(2), charge.total.toFixed(2)]).toEqual(["14.15", "1.42", "15.57"]);
  expect(db.order.create).not.toHaveBeenCalled();
});
