import "server-only";
import { OrderStatus, PaymentStatus, Prisma, TableStatus } from "@/generated/prisma/client";
import { AdminMutationError } from "@/lib/admin-mutation";
import { activeOrderStatuses } from "@/lib/admin-orders";
import { displayOrderItem, orderItemDisplayQuery as orderItems, orderOptionNames } from "@/lib/order-item-display";
import { maskReceiptPhone } from "@/lib/receipt-format";
import { prisma } from "@/lib/prisma";
import { reportTimeZone } from "@/lib/report-period";
import { getAdminInventory } from "@/services/inventory-admin.service";
import { cancelOrderStock, deductOrderStock, lockRestaurantStock, type StockAction } from "@/services/inventory/order-stock";
import { utcTimestamp } from "@/services/report.service";
import type { OrderHistoryFilters } from "@/validations/order-admin";

const activeStatuses = { in: [...activeOrderStatuses] };
const earliestFirst = [{ createdAt: "asc" }, { id: "asc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
const latestFirst = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.OrderOrderByWithRelationInput[];
const orderSummary = {
  id: true, status: true, total: true, createdAt: true, guestName: true, guestPhone: true,
  table: { select: { number: true } },
  user: { select: { name: true } },
} satisfies Prisma.OrderSelect;

function serializeOrder(order: Prisma.OrderGetPayload<{ select: typeof orderSummary }>) {
  return {
    id: order.id,
    status: order.status,
    total: order.total.toFixed(2),
    createdAt: order.createdAt.toISOString(),
    tableNumber: order.table.number,
    customerName: order.guestName || order.user?.name || "Guest",
    maskedPhone: maskReceiptPhone(order.guestPhone),
  };
}

export async function getActiveAdminOrders(restaurantId: string) {
  const orders = await prisma.order.findMany({
    where: { restaurantId, status: activeStatuses },
    orderBy: earliestFirst,
    select: queueOrderSelect(restaurantId),
  });
  return orders.map(serializeQueueOrder);
}

export type ActiveAdminOrder = Awaited<ReturnType<typeof getActiveAdminOrders>>[number];

function queueOrderSelect(restaurantId: string) {
  return {
    ...orderSummary,
    items: { ...orderItems, where: { menuItem: { restaurantId } },
      select: { ...orderItems.select, stockDeducted: true, stockDeductedQuantity: true } },
    payments: {
      where: { status: PaymentStatus.PAID }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: 1, select: { provider: true, amount: true },
    },
  } satisfies Prisma.OrderSelect;
}

function serializeQueueOrder(order: Prisma.OrderGetPayload<{ select: ReturnType<typeof queueOrderSelect> }>) {
  const payment = order.payments[0];
  return {
    ...serializeOrder(order),
    stockWasDeducted: order.items.some((item) => item.stockDeductedQuantity > 0 || item.stockDeducted),
    items: order.items.map((item) => ({
      ...displayOrderItem(item), size: item.variantName, options: orderOptionNames(item.selectedOptions),
    })),
    payment: payment ? { provider: payment.provider, amount: payment.amount.toFixed(2) } : null,
  };
}

export async function getRecentCompletedOrders(restaurantId: string) {
  const orders = await prisma.order.findMany({
    where: { restaurantId, status: OrderStatus.COMPLETED }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 6,
    select: queueOrderSelect(restaurantId),
  });
  return orders.map(serializeQueueOrder);
}

export async function getAdminTableActivity(restaurantId: string) {
  const tables = await prisma.table.findMany({
    where: { restaurantId },
    orderBy: { number: "asc" },
    select: {
      id: true, number: true, status: true,
      orders: {
        where: { restaurantId, status: activeStatuses },
        orderBy: earliestFirst,
        select: {
          id: true, total: true, status: true,
          payments: { where: { status: PaymentStatus.PAID }, take: 1, select: { id: true } },
          items: { select: { quantity: true } },
        },
      },
    },
  });
  return tables.map(({ orders, ...table }) => {
    const unpaid = orders.filter(({ payments }) => payments.length === 0);
    return {
      ...table,
      activeTotal: unpaid.length
        ? unpaid.reduce((total, order) => total.plus(order.total), new Prisma.Decimal(0)).toFixed(2)
        : null,
      activeItemCount: unpaid.reduce((count, order) => count + order.items.reduce((units, item) => units + item.quantity, 0), 0),
      awaitingPayment: unpaid.some(({ status }) => status === OrderStatus.SERVED),
      orders: orders.map(({ id, total }) => ({ id, total: total.toFixed(2) })),
    };
  });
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

export async function updateAdminOrderStatus(restaurantId: string, orderId: string, status: keyof typeof priorStatuses,
  stockAction?: StockAction, createdById?: string) {
  await prisma.$transaction(async (db) => {
    const tableId = await lockOrderTable(db, restaurantId, orderId);
    if (status === OrderStatus.CANCELLED) {
      const order = await db.order.findUniqueOrThrow({ where: { id: orderId, restaurantId },
        select: { status: true, _count: { select: { items: {
          where: { OR: [{ stockDeductedQuantity: { gt: 0 } }, { stockDeducted: true }] },
        } } } } });
      if ((order.status === OrderStatus.PREPARING || order.status === OrderStatus.SERVED) && order._count.items) {
        if (order.status === OrderStatus.SERVED && !stockAction) {
          throw new AdminMutationError("Choose whether to restore stock or record wastage.", 400);
        }
        await lockRestaurantStock(db, restaurantId);
        await cancelOrderStock(db, restaurantId, orderId, stockAction ?? "RESTORE", createdById);
      }
    }
    const updated = await db.order.updateMany({
      where: { id: orderId, restaurantId, status: { in: priorStatuses[status] } },
      data: { status },
    });
    if (!updated.count) throw new AdminMutationError("This order can no longer make that status change.", 409);
    if (status === OrderStatus.PREPARING) {
      await lockRestaurantStock(db, restaurantId);
      await deductOrderStock(db, restaurantId, orderId, undefined, createdById);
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
    items: order.items.map(displayOrderItem),
    payments: order.payments.map((payment) => ({
      ...payment, amount: payment.amount.toFixed(2), updatedAt: payment.updatedAt.toISOString(),
    })),
    feedback: order.feedback,
  };
}

export type AdminOrderDetail = NonNullable<Awaited<ReturnType<typeof getAdminOrderDetail>>>;

export async function getAdminDashboardSummary(restaurantId: string) {
  const now = new Date();
  const today = businessDate.format(now);
  const start = startOfBusinessDay(today);
  const end = endOfBusinessDay(today);
  const yesterday = new Date(start.getTime() - dayLength);
  const day = { gte: start, lt: end };
  const [orders, previousOrders, sales, paidOrdersToday, activeOrders, tables, inventory, feedback, recent] = await Promise.all([
    prisma.order.count({ where: { restaurantId, createdAt: day } }),
    prisma.order.count({ where: { restaurantId, createdAt: { gte: yesterday, lt: start } } }),
    prisma.$queryRaw<{ hour: number; current: boolean; revenue: Prisma.Decimal }[]>`
      SELECT
        EXTRACT(hour FROM timezone(${reportTimeZone}, p."updatedAt" AT TIME ZONE 'UTC'))::int AS hour,
        p."updatedAt" >= ${utcTimestamp(start)} AS current,
        SUM(p.amount) AS revenue
      FROM "Payment" p
      JOIN "Order" o ON o.id = p."orderId"
      WHERE o."restaurantId" = ${restaurantId}
        AND p.status = 'PAID'
        AND p."updatedAt" >= ${utcTimestamp(yesterday)}
        AND p."updatedAt" < ${utcTimestamp(end)}
      GROUP BY 1, 2
    `,
    prisma.order.count({ where: { restaurantId, payments: { some: { status: PaymentStatus.PAID, updatedAt: day } } } }),
    prisma.order.count({ where: { restaurantId, status: activeStatuses } }),
    getAdminTableActivity(restaurantId),
    getAdminInventory(restaurantId),
    prisma.feedback.aggregate({
      where: { order: { restaurantId }, createdAt: day }, _avg: { rating: true }, _count: { rating: true },
    }),
    prisma.order.findMany({
      where: { restaurantId },
      orderBy: latestFirst,
      take: 6,
      select: {
        id: true, status: true, createdAt: true, table: { select: { number: true } },
        _count: { select: { items: true } },
        items: {
          ...orderItems,
          where: { menuItem: { restaurantId } },
          take: 3,
          select: { itemName: true, quantity: true, menuItem: { select: { name: true } } },
        },
      },
    }),
  ]);
  const todaySales = sales.filter((bucket) => bucket.current);
  const priorSales = sales.filter((bucket) => !bucket.current);
  const sumRevenue = (buckets: typeof sales) => buckets.reduce((sum, bucket) => sum.plus(bucket.revenue), new Prisma.Decimal(0));
  const revenue = sumRevenue(todaySales);
  const amountsByHour = new Map(todaySales.map(({ hour, revenue }) => [hour, revenue.toNumber()]));
  const elapsedHour = Math.max(Math.floor((now.getTime() - start.getTime()) / 3600000), ...amountsByHour.keys());
  const hourlyRevenue = Array.from({ length: elapsedHour + 1 }, (_, hour) => ({ hour, revenue: amountsByHour.get(hour) ?? 0 }));

  return {
    date: now.toISOString(), orders, previousOrders, revenue: revenue.toNumber(), previousRevenue: sumRevenue(priorSales).toNumber(),
    paidOrdersToday, averageTicket: paidOrdersToday ? revenue.div(paidOrdersToday).toDecimalPlaces(2).toNumber() : null,
    activeOrders, tables, hourlyRevenue, hasSales: todaySales.length > 0,
    lowStock: inventory.filter(({ status, isActive }) => isActive && status !== "OK").map(({ name }) => name),
    needsStockCount: inventory.filter(({ needsStockCount, isActive }) => isActive && needsStockCount).map(({ name }) => name),
    averageRating: feedback._avg.rating, reviewCount: feedback._count.rating,
    recent: recent.map((order) => ({
      id: order.id, status: order.status, tableNumber: order.table.number, createdAt: order.createdAt.toISOString(),
      items: order.items.map(({ itemName, quantity, menuItem }) => ({ name: itemName ?? menuItem.name, quantity })),
      otherItems: Math.max(0, order._count.items - order.items.length),
    })),
  };
}
