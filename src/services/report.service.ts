import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { dayMilliseconds, reportTimeZone, type ReportPeriod } from "@/lib/report-period";
import { prisma } from "@/lib/prisma";

export function utcTimestamp(date: Date) {
  return Prisma.sql`(to_timestamp(${date.getTime() / 1000}::double precision) AT TIME ZONE 'UTC')`;
}

export function paidOrders(restaurantId: string, start: Date, end: Date) {
  return Prisma.sql`
    SELECT o.id, o.total, o."createdAt"
    FROM "Order" o
    WHERE o."restaurantId" = ${restaurantId}
      AND o.status = 'COMPLETED'
      AND o."createdAt" >= ${utcTimestamp(start)}
      AND o."createdAt" < ${utcTimestamp(end)}
      AND EXISTS (SELECT 1 FROM "Payment" p WHERE p."orderId" = o.id AND p.status = 'PAID')
  `;
}

type DailyRevenue = { day: string; revenue: string };
type HourlyOrders = { hour: number; orders: number };

type PeriodTotals = {
  revenue: Prisma.Decimal;
  orders: bigint;
  previousRevenue: Prisma.Decimal;
  previousOrders: bigint;
  averageRating: Prisma.Decimal | null;
  previousRating: Prisma.Decimal | null;
  feedbackCount: bigint;
  daily: DailyRevenue[];
  hourly: HourlyOrders[];
};

async function getPeriodTotals(restaurantId: string, period: ReportPeriod, db: Prisma.TransactionClient) {
  const [totals] = await db.$queryRaw<PeriodTotals[]>`
    WITH paid_orders AS (${paidOrders(restaurantId, period.previousStart, period.end)}),
    current_orders AS (
      SELECT *, timezone(${reportTimeZone}, "createdAt" AT TIME ZONE 'UTC') AS local_time
      FROM paid_orders
      WHERE "createdAt" >= ${utcTimestamp(period.start)}
    ),
    daily_sales AS (
      SELECT local_time::date AS day, sum(total) AS revenue
      FROM current_orders GROUP BY local_time::date
    ),
    hourly_sales AS (
      SELECT extract(hour FROM local_time)::int AS hour, count(*) AS orders
      FROM current_orders GROUP BY extract(hour FROM local_time)
    ),
    feedback_stats AS (
      SELECT
        avg(f.rating) FILTER (WHERE o."createdAt" >= ${utcTimestamp(period.start)}) AS rating,
        avg(f.rating) FILTER (WHERE o."createdAt" < ${utcTimestamp(period.start)}) AS "previousRating",
        count(*) FILTER (WHERE o."createdAt" >= ${utcTimestamp(period.start)}) AS count
      FROM "Feedback" f JOIN paid_orders o ON o.id = f."orderId"
    )
    SELECT
      COALESCE((SELECT sum(total) FROM current_orders), 0) AS revenue,
      (SELECT count(*) FROM current_orders) AS orders,
      COALESCE(sum(total) FILTER (WHERE "createdAt" < ${utcTimestamp(period.start)}), 0) AS "previousRevenue",
      count(*) FILTER (WHERE "createdAt" < ${utcTimestamp(period.start)}) AS "previousOrders",
      (SELECT rating FROM feedback_stats) AS "averageRating",
      (SELECT "previousRating" FROM feedback_stats) AS "previousRating",
      (SELECT count FROM feedback_stats) AS "feedbackCount",
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('day', day::text, 'revenue', revenue::text) ORDER BY day)
        FROM daily_sales
      ), '[]'::jsonb) AS daily,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('hour', hour, 'orders', orders) ORDER BY hour)
        FROM hourly_sales
      ), '[]'::jsonb) AS hourly
    FROM paid_orders
  `;
  return totals;
}

export type ItemSales = {
  id: string;
  name: string;
  category: string;
  units: number;
  revenue: string;
  estimatedProfit: string | null;
};

type CategorySales = { id: string; name: string; revenue: string; share: number };

export async function getReportItemSales(restaurantId: string, period: ReportPeriod, db: Prisma.TransactionClient = prisma) {
  const [result] = await db.$queryRaw<{ items: ItemSales[]; categories: CategorySales[] }[]>`
    WITH paid_orders AS (${paidOrders(restaurantId, period.start, period.end)}),
    sold AS (
      SELECT oi."menuItemId", sum(oi.quantity) AS units, sum(oi.quantity * oi."unitPrice") AS revenue
      FROM "OrderItem" oi JOIN paid_orders o ON o.id = oi."orderId"
      GROUP BY oi."menuItemId"
    ),
    sold_names AS (
      SELECT DISTINCT ON (oi."menuItemId") oi."menuItemId", oi."itemName"
      FROM "OrderItem" oi JOIN paid_orders o ON o.id = oi."orderId"
      WHERE oi."itemName" IS NOT NULL
      ORDER BY oi."menuItemId", oi."createdAt" DESC, oi.id DESC
    ),
    item_sales AS (
      SELECT m.id, COALESCE(n."itemName", m.name) AS name, c.id AS category_id, c.name AS category,
        COALESCE(s.units, 0) AS units, COALESCE(s.revenue, 0) AS revenue,
        COALESCE(s.revenue, 0) - COALESCE(s.units, 0) * m."costPrice" AS profit
      FROM "MenuItem" m
      JOIN "Category" c ON c.id = m."categoryId" AND c."restaurantId" = m."restaurantId"
      LEFT JOIN sold s ON s."menuItemId" = m.id
      LEFT JOIN sold_names n ON n."menuItemId" = m.id
      WHERE m."restaurantId" = ${restaurantId}
        AND (s.units > 0 OR (NOT m."isArchived" AND NOT c."isArchived"))
    ),
    category_sales AS (
      SELECT category_id, category, sum(revenue) AS revenue
      FROM item_sales GROUP BY category_id, category HAVING sum(revenue) > 0
    )
    SELECT
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', id, 'name', name, 'category', category, 'units', units,
          'revenue', round(revenue, 2)::text, 'estimatedProfit', round(profit, 2)::text
        ) ORDER BY units DESC, name, id)
        FROM item_sales
      ), '[]'::jsonb) AS items,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', category_id, 'name', category, 'revenue', round(revenue, 2)::text,
          'share', revenue * 100 / (SELECT sum(revenue) FROM category_sales)
        ) ORDER BY revenue DESC, category, category_id)
        FROM category_sales
      ), '[]'::jsonb) AS categories
  `;
  return result;
}

function percentChange(value: number, previous: number) {
  return previous === 0 ? null : (value - previous) / previous * 100;
}

function revenueSeries(daily: DailyRevenue[], from: string, to: string) {
  const series: { date: number; revenue: number }[] = [];
  let next = Date.parse(from);
  const last = Date.parse(to);

  // Two zero points represent a run of empty days without sending a row for each one.
  function fillGap(until: number) {
    if (next >= until) return;
    series.push({ date: next, revenue: 0 });
    if (until - next > dayMilliseconds) series.push({ date: until - dayMilliseconds, revenue: 0 });
  }

  for (const day of daily) {
    const date = Date.parse(day.day);
    fillGap(date);
    series.push({ date, revenue: Number(day.revenue) });
    next = date + dayMilliseconds;
  }
  fillGap(last + dayMilliseconds);
  return series;
}

export async function getSalesReport(restaurantId: string, period: ReportPeriod, db: Prisma.TransactionClient = prisma) {
  const [totals, { items, categories }] = await Promise.all([
    getPeriodTotals(restaurantId, period, db),
    getReportItemSales(restaurantId, period, db),
  ]);
  const revenue = totals.revenue.toNumber();
  const orders = Number(totals.orders);
  const averageOrderValue = orders ? revenue / orders : 0;
  const previousRevenue = totals.previousRevenue.toNumber();
  const previousOrders = Number(totals.previousOrders);
  const previousAverage = previousOrders ? previousRevenue / previousOrders : 0;
  const hourly = new Map(totals.hourly.map((row) => [row.hour, row.orders]));

  return {
    revenue, orders, averageOrderValue,
    change: {
      revenue: percentChange(revenue, previousRevenue),
      orders: percentChange(orders, previousOrders),
      averageOrderValue: percentChange(averageOrderValue, previousAverage),
    },
    averageRating: totals.averageRating?.toNumber() ?? null,
    previousRating: totals.previousRating?.toNumber() ?? null,
    feedbackCount: Number(totals.feedbackCount),
    dailyRevenue: revenueSeries(totals.daily, period.from, period.to),
    hourlyOrders: Array.from({ length: 24 }, (_, hour) => ({ hour, orders: hourly.get(hour) ?? 0 })),
    topItems: items.filter(({ units }) => units > 0).slice(0, 5),
    bottomItems: [...items].sort((a, b) => a.units - b.units || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).slice(0, 5),
    items, categories,
  };
}

export type SalesReport = Awaited<ReturnType<typeof getSalesReport>>;
