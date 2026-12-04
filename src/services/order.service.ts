import { randomUUID } from "node:crypto";
import { OrderStatus, Prisma, TableStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { deductOrderStock, lockRestaurantStock } from "@/services/inventory-stock.service";
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS, withinOrderLimits, type OrderInput } from "@/validations/order";

const activeStatuses = [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.SERVED];

export class OrderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function placeOrder(input: OrderInput, userId?: string) {
  const { restaurantId, tableId, items, guestName, guestPhone } = input;

  return prisma.$transaction(async (db) => {
    // Updating the table first locks its row until commit, serializing placements at that table.
    const table = await db.table.update({
      where: { restaurantId_id: { restaurantId, id: tableId } },
      data: { status: TableStatus.OCCUPIED },
      select: { restaurant: { select: { taxPercent: true } } },
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new OrderError("Table not found.", 404);
      }
      throw error;
    });

    await lockRestaurantStock(db, restaurantId);
    const menuItems = await db.menuItem.findMany({
      where: { restaurantId, id: { in: [...new Set(items.map((item) => item.menuItemId))] } },
      select: { id: true, name: true, price: true, isAvailable: true },
    });
    const menuById = new Map(menuItems.map((item) => [item.id, item]));

    const newItems = items.map(({ menuItemId, quantity, note }) => {
      const item = menuById.get(menuItemId);
      if (!item) throw new OrderError("An item is no longer on this menu.", 400);
      if (!item.isAvailable) throw new OrderError(`${item.name} is unavailable.`, 409);
      return { menuItemId, quantity, unitPrice: item.price, note: note || null };
    });

    const activeOrder = await db.order.findFirst({
      where: { restaurantId, tableId, status: { in: activeStatuses } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true, status: true, userId: true, guestName: true, guestPhone: true,
        items: { take: MAX_ORDER_ITEMS + 1, select: { menuItemId: true, quantity: true, unitPrice: true } },
        payments: { where: { provider: "razorpay" }, select: { id: true }, take: 1 },
      },
    });

    if (activeOrder?.payments.length) {
      throw new OrderError("Payment has started for this bill. Finish paying before placing another order.", 409);
    }

    const combinedItems = [...(activeOrder?.items ?? []), ...newItems];
    if (!withinOrderLimits(combinedItems)) {
      throw new OrderError(`A bill can contain up to ${MAX_ORDER_ITEMS} lines and ${MAX_ITEM_QUANTITY} units of each item.`, 409);
    }
    const subtotal = combinedItems.reduce(
      (sum, item) => sum.plus(item.unitPrice.times(item.quantity)),
      new Prisma.Decimal(0),
    );
    const tax = subtotal.times(table.restaurant.taxPercent).div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const total = subtotal.plus(tax);

    if (total.greaterThan("9999999999.99")) {
      throw new OrderError("The order total exceeds the supported amount.", 400);
    }

    const data = {
      subtotal, tax, total,
      userId: activeOrder?.userId ?? userId ?? null,
      guestName: (activeOrder?.guestName ?? guestName) || null,
      guestPhone: (activeOrder?.guestPhone ?? guestPhone) || null,
    };
    const order = activeOrder
      ? await db.order.update({ where: { id: activeOrder.id, restaurantId }, data, select: { id: true } })
      : await db.order.create({ data: { ...data, id: randomUUID(), restaurantId, tableId }, select: { id: true } });

    const placedItems = await db.orderItem.createManyAndReturn({
      data: newItems.map((item) => ({ ...item, orderId: order.id })),
      select: { id: true },
    });
    if (activeOrder?.status === OrderStatus.PREPARING || activeOrder?.status === OrderStatus.SERVED) {
      await deductOrderStock(db, restaurantId, order.id, placedItems.map(({ id }) => id));
    }

    return { orderId: order.id };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 10000, timeout: 20000 });
}
