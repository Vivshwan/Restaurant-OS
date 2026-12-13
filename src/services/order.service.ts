import { randomUUID } from "node:crypto";
import { OrderStatus, Prisma, TableStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { deductOrderStock, lockRestaurantStock } from "@/services/inventory/order-stock";
import { OrderError, priceOrderItems } from "@/services/order-pricing.service";
import { billLinesSchema, MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS, type OrderInput } from "@/validations/order";

export { OrderError } from "@/services/order-pricing.service";

const activeStatuses = [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.SERVED];

const mergeFields = {
  menuItemId: true, quantity: true, unitPrice: true, note: true, itemName: true,
  variantId: true, variantName: true, selectedOptions: true, portionFactor: true, inventorySnapshot: true,
} satisfies Prisma.OrderItemSelect;

function lineKey(line: Prisma.OrderItemGetPayload<{ select: typeof mergeFields }>) {
  const options = Array.isArray(line.selectedOptions) ? line.selectedOptions : [];
  const snapshots = options.map((option) => {
    if (option && typeof option === "object" && !Array.isArray(option)) {
      return JSON.stringify([option.optionId, option.name, option.priceDelta]);
    }
    return JSON.stringify([option]);
  }).sort();
  // Preserve separate notes, charged prices and snapshots when the catalog changes.
  return JSON.stringify([
    line.menuItemId, line.variantId, snapshots, line.note, line.unitPrice,
    line.itemName, line.variantName, line.portionFactor,
    line.inventorySnapshot && typeof line.inventorySnapshot === "object"
      ? Object.entries(line.inventorySnapshot).sort(([a], [b]) => a.localeCompare(b)) : null,
  ]);
}

export async function placeOrder(input: OrderInput, { id: userId, verifiedPhone }: { id: string; verifiedPhone: string | null }) {
  const { restaurantId, tableId, items, guestName } = input;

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
    const newItems = await priceOrderItems(db, restaurantId, items);

    const activeOrder = await db.order.findFirst({
      where: { restaurantId, tableId, userId, status: { in: activeStatuses } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true, status: true, guestName: true,
        items: {
          take: MAX_ORDER_ITEMS + 1,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          select: { ...mergeFields, id: true, stockDeducted: true, stockDeductedQuantity: true },
        },
        payments: { where: { provider: "razorpay" }, select: { id: true }, take: 1 },
      },
    });

    if (activeOrder?.payments.length) {
      throw new OrderError("Payment has started for this bill. Finish paying before placing another order.", 409);
    }

    const existingItems = activeOrder?.items ?? [];
    const mergeable = new Map<string, { quantity: number; id?: string }>();
    for (const item of existingItems) {
      // Older deducted lines have no snapshot or reliable numeric claim.
      if (item.stockDeducted && item.stockDeductedQuantity === 0) continue;
      const key = lineKey(item);
      if (!mergeable.has(key)) mergeable.set(key, item);
    }
    const additions: typeof newItems = [];
    const updates = new Map<string, number>();
    for (const item of newItems) {
      const key = lineKey(item);
      const existing = mergeable.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        if (existing.id) updates.set(existing.id, existing.quantity);
      } else {
        additions.push(item);
        mergeable.set(key, item);
      }
    }

    const combinedItems = [...existingItems, ...additions];
    if (!billLinesSchema.safeParse(combinedItems).success) {
      throw new OrderError(`A bill can contain up to ${MAX_ORDER_ITEMS} lines and ${MAX_ITEM_QUANTITY} units per line.`, 409);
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
      userId,
      guestName: (activeOrder?.guestName ?? guestName) || null,
      guestPhone: verifiedPhone,
    };
    const order = activeOrder
      ? await db.order.update({ where: { id: activeOrder.id, restaurantId }, data, select: { id: true } })
      : await db.order.create({ data: { ...data, id: randomUUID(), restaurantId, tableId }, select: { id: true } });

    for (const [id, quantity] of updates) {
      await db.orderItem.update({ where: { id, orderId: order.id }, data: { quantity } });
    }
    const placedItems = additions.length ? await db.orderItem.createManyAndReturn({
      data: additions.map((item) => ({ ...item, orderId: order.id })),
      select: { id: true },
    }) : [];
    if (activeOrder?.status === OrderStatus.PREPARING || activeOrder?.status === OrderStatus.SERVED) {
      await deductOrderStock(db, restaurantId, order.id, [...updates.keys(), ...placedItems.map(({ id }) => id)], userId);
    }

    return { orderId: order.id };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 10000, timeout: 20000 });
}
