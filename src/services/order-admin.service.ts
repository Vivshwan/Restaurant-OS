import "server-only";
import { OrderStatus, PaymentStatus, Prisma, TableStatus } from "@/generated/prisma/client";
import { AdminMutationError } from "@/lib/admin-mutation";
import { activeOrderStatuses } from "@/lib/admin-orders";
import { prisma } from "@/lib/prisma";
import { deductOrderStock, lockRestaurantStock } from "@/services/inventory-stock.service";
import type { OrderHistoryFilters } from "@/validations/order-admin";

const activeStatuses = { in: [...activeOrderStatuses] };
const earliestFirst = [{ createdAt: "asc" }, { id: "asc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
const latestFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
const orderSummary = {
  id: true, status: true, total: true, createdAt: true, guestName: true,
  table: { select: { number: true } },
  user: { select: { name: true } },
} satisfies Prisma.OrderSelect;
const orderItems = {
  orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  select: { id: true, quantity: true, note: true, unitPrice: true, menuItem: { select: { name: true } } },
} satisfies Prisma.Order$itemsArgs;

function serializeOrder(order: Prisma.OrderGetPayload<{ select: typeof orderSummary }>) {
  return {
    id: order.id,
    status: order.status,
    total: order.total.toFixed(2),
    createdAt: order.createdAt.toISOString(),
    tableNumber: order.table.number,
    customerName: order.user?.name || order.guestName || "Guest",
  };
}

function serializeItem(item: Prisma.OrderItemGetPayload<{ select: typeof orderItems.select }>) {
  return {
    id: item.id, name: item.menuItem.name, quantity: item.quantity,
    note: item.note, unitPrice: item.unitPrice.toFixed(2),
  };
}

export async function getActiveAdminOrders(restaurantId: string) {
  const orders = await prisma.order.findMany({
    where: { restaurantId, status: activeStatuses },
    orderBy: earliestFirst,
    select: { ...orderSummary, items: { ...orderItems, where: { menuItem: { restaurantId } } } },
  });
  return orders.map((order) => ({ ...serializeOrder(order), items: order.items.map(serializeItem) }));
}

export type ActiveAdminOrder = Awaited<ReturnType<typeof getActiveAdminOrders>>[number];

export async function getAdminTableActivity(restaurantId: string) {
  const tables = await prisma.table.findMany({
    where: { restaurantId },
    orderBy: { number: "asc" },
    select: {
      id: true, number: true, status: true,
      orders: {
        where: { restaurantId, status: activeStatuses },
        orderBy: earliestFirst,
        select: { id: true, total: true },
      },
    },
  });
  return tables.map(({ orders, ...table }) => ({
    ...table,
    activeTotal: orders.length
      ? orders.reduce((total, order) => total.plus(order.total), new Prisma.Decimal(0)).toFixed(2)
      : null,
    orders: orders.map(({ id, total }) => ({ id, total: total.toFixed(2) })),
  }));
}

export type AdminTableActivity = Awaited<ReturnType<typeof getAdminTableActivity>>[number];

async function lockOrderTable(db: Prisma.TransactionClient, restaurantId: string, orderId: string) {
  // Placement and online payment also acquire this table lock before changing a bill.
  const [table] = await db.$queryRaw<{ id: string }[]>`
    SELECT t.id FROM "Table" AS t
    JOIN "Order" AS o ON o."tableId" = t.id AND o."restaurantId" = t."restaurantId"
    WHERE o.id = ${orderId} AND t."restaurantId" = ${restaurantId}
    FOR UPDATE OF t
  `;
  if (!table) throw new AdminMutationError("Order not found in your restaurant.", 404);
  return table.id;
}

async function releaseTableIfIdle(db: Prisma.TransactionClient, restaurantId: string, tableId: string) {
  await db.table.updateMany({
    where: { id: tableId, restaurantId, orders: { none: { restaurantId, status: activeStatuses } } },
    data: { status: TableStatus.FREE },
  });
}

const priorStatuses = {
  PREPARING: [OrderStatus.PLACED],
  SERVED: [OrderStatus.PREPARING],
  CANCELLED: [...activeOrderStatuses],
};

export async function updateAdminOrderStatus(restaurantId: string, orderId: string, status: keyof typeof priorStatuses) {
  await prisma.$transaction(async (db) => {
    const tableId = await lockOrderTable(db, restaurantId, orderId);
    const updated = await db.order.updateMany({
      where: { id: orderId, restaurantId, status: { in: priorStatuses[status] } },
      data: { status },
    });
    if (!updated.count) throw new AdminMutationError("This order can no longer make that status change.", 409);
    if (status === OrderStatus.PREPARING) {
      await lockRestaurantStock(db, restaurantId);
      await deductOrderStock(db, restaurantId, orderId);
    }
    if (status === OrderStatus.CANCELLED) await releaseTableIfIdle(db, restaurantId, tableId);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 20000 });
  return status === OrderStatus.CANCELLED ? "Order cancelled." : "Order status updated.";
}

export async function recordCounterPayment(restaurantId: string, orderId: string, confirmedTotal: string) {
  await prisma.$transaction(async (db) => {
    const tableId = await lockOrderTable(db, restaurantId, orderId);
    const where = { id: orderId, restaurantId };
    const order = await db.order.findUniqueOrThrow({
      where,
      select: {
        status: true, total: true,
        payments: { select: { provider: true, status: true } },
      },
    });
    if (order.status === OrderStatus.COMPLETED && order.payments.some(
      (payment) => payment.provider === "cash" && payment.status === PaymentStatus.PAID,
    )) return;
    if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.COMPLETED ||
        order.payments.some((payment) => payment.status === PaymentStatus.PAID)) {
      throw new AdminMutationError("This order is no longer open for payment.", 409);
    }
    if (!order.total.equals(confirmedTotal)) {
      throw new AdminMutationError("The bill total changed. Review the new total before taking payment.", 409);
    }
    if (order.payments.some((payment) => payment.provider === "razorpay" &&
        (payment.status === PaymentStatus.PENDING || payment.status === PaymentStatus.FAILED))) {
      throw new AdminMutationError("Razorpay checkout is open for this bill. Finish that payment before closing the order.", 409);
    }
    await db.order.update({
      where,
      data: {
        status: OrderStatus.COMPLETED,
        payments: {
          create: { provider: "cash", providerOrderId: orderId, amount: order.total, status: PaymentStatus.PAID },
        },
      },
    });
    await releaseTableIfIdle(db, restaurantId, tableId);
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 20000 });
  return "Counter payment recorded.";
}

const historyPageSize = 20;
const dayLength = 24 * 60 * 60 * 1000;
const businessDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
});

function startOfBusinessDay(date: string) {
  return new Date(`${date}T00:00:00+05:30`);
}

function endOfBusinessDay(date: string) {
  return new Date(startOfBusinessDay(date).getTime() + dayLength);
}

export async function getAdminOrderHistory(restaurantId: string, filters: OrderHistoryFilters) {
  const where: Prisma.OrderWhereInput = {
    restaurantId,
    status: filters.status,
    tableId: filters.table,
    id: filters.q ? { contains: filters.q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } : undefined,
    createdAt: {
      gte: filters.from ? startOfBusinessDay(filters.from) : undefined,
      lt: filters.to ? endOfBusinessDay(filters.to) : undefined,
    },
  };
  const total = await prisma.order.count({ where });
  const pages = Math.max(1, Math.ceil(total / historyPageSize));
  const page = Math.min(filters.page, pages);
  const orders = await prisma.order.findMany({
    where,
    orderBy: latestFirst,
    skip: (page - 1) * historyPageSize,
    take: historyPageSize,
    select: orderSummary,
  });
  return { orders: orders.map(serializeOrder), page, pages, total };
}

export async function getAdminOrderDetail(restaurantId: string, orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId, restaurantId },
    select: {
      ...orderSummary, subtotal: true, tax: true,
      items: { ...orderItems, where: { menuItem: { restaurantId } } },
      payments: {
        orderBy: latestFirst,
        select: { id: true, provider: true, providerPaymentId: true, amount: true, status: true, updatedAt: true },
      },
      feedback: { select: { rating: true, comment: true } },
    },
  });
  if (!order) return null;
  return {
    ...serializeOrder(order),
    subtotal: order.subtotal.toFixed(2),
    tax: order.tax.toFixed(2),
    items: order.items.map(serializeItem),
    payments: order.payments.map((payment) => ({
      ...payment, amount: payment.amount.toFixed(2), updatedAt: payment.updatedAt.toISOString(),
    })),
    feedback: order.feedback,
  };
}

export type AdminOrderDetail = NonNullable<Awaited<ReturnType<typeof getAdminOrderDetail>>>;

export async function getAdminDashboardSummary(restaurantId: string) {
  const today = businessDate.format(new Date());
  const day = { gte: startOfBusinessDay(today), lt: endOfBusinessDay(today) };
  const [orders, paid, activeOrders, occupiedTables] = await Promise.all([
    prisma.order.count({ where: { restaurantId, createdAt: day } }),
    // The payment flow updates this timestamp when a payment becomes paid.
    prisma.payment.aggregate({
      where: { order: { restaurantId }, status: PaymentStatus.PAID, updatedAt: day }, _sum: { amount: true },
    }),
    prisma.order.count({ where: { restaurantId, status: activeStatuses } }),
    prisma.table.count({ where: { restaurantId, status: { not: TableStatus.FREE } } }),
  ]);
  return { orders, revenue: paid._sum.amount?.toNumber() ?? 0, activeOrders, occupiedTables };
}
