import { expect, test, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { getReportPeriod } from "@/lib/report-period";
import { getSalesReport } from "@/services/report.service";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

test("sets weekly report boundaries at IST midnight and compares an equally long prior period", () => {
  const period = getReportPeriod({ period: "weekly" }, new Date("2026-01-04T19:00:00Z"));
  expect(period.from).toBe("2025-12-30");
  expect(period.to).toBe("2026-01-05");
  expect(period.start.toISOString()).toBe("2025-12-29T18:30:00.000Z");
  expect(period.end.toISOString()).toBe("2026-01-05T18:30:00.000Z");
  expect(period.previousStart.toISOString()).toBe("2025-12-22T18:30:00.000Z");
});

test("computes period changes and fills missing days and hours in the sales report", async () => {
  const period = getReportPeriod({ period: "weekly", from: "2026-03-01", to: "2026-03-05" });
  const query = vi.fn()
    .mockResolvedValueOnce([{
      revenue: new Prisma.Decimal("230"), orders: BigInt(5), previousRevenue: new Prisma.Decimal("100"), previousOrders: BigInt(4),
      averageRating: new Prisma.Decimal("4.5"), previousRating: new Prisma.Decimal("4"), feedbackCount: BigInt(2),
      daily: [{ day: "2026-03-02", revenue: "130" }, { day: "2026-03-05", revenue: "100" }],
      hourly: [{ hour: 13, orders: 2 }, { hour: 19, orders: 3 }],
    }])
    .mockResolvedValueOnce([{ items: [
      { id: "a", name: "Dosa", category: "Mains", units: 5, revenue: "130", estimatedProfit: "80" },
      { id: "b", name: "Nachos", category: "Sides", units: 2, revenue: "100", estimatedProfit: null },
      { id: "c", name: "Tea", category: "Drinks", units: 0, revenue: "0", estimatedProfit: null },
    ], categories: [] }]);

  const report = await getSalesReport("restaurant", period, { $queryRaw: query } as unknown as Prisma.TransactionClient);
  expect(report).toMatchObject({
    revenue: 230, orders: 5, averageOrderValue: 46, averageRating: 4.5, previousRating: 4, feedbackCount: 2,
    change: { revenue: 130, orders: 25, averageOrderValue: 84 },
  });
  expect(report.dailyRevenue).toEqual([0, 130, 0, 0, 100].map((revenue, index) => ({
    date: Date.UTC(2026, 2, index + 1), revenue,
  })));
  expect(report.hourlyOrders).toHaveLength(24);
  expect(report.hourlyOrders[0]).toEqual({ hour: 0, orders: 0 });
  expect(report.hourlyOrders[19]).toEqual({ hour: 19, orders: 3 });
  expect(report.topItems.map(({ id }) => id)).toEqual(["a", "b"]);
  expect(report.bottomItems.map(({ id }) => id)).toEqual(["c", "b", "a"]);
});

test("reports no percentage change or average ticket when there is no comparison or sales data", async () => {
  const period = getReportPeriod({ period: "weekly", from: "2026-03-01", to: "2026-03-01" });
  const query = vi.fn()
    .mockResolvedValueOnce([{
      revenue: new Prisma.Decimal(0), orders: BigInt(0), previousRevenue: new Prisma.Decimal(0), previousOrders: BigInt(0),
      averageRating: null, previousRating: null, feedbackCount: BigInt(0), daily: [], hourly: [],
    }])
    .mockResolvedValueOnce([{ items: [], categories: [] }]);
  const report = await getSalesReport("restaurant", period, { $queryRaw: query } as unknown as Prisma.TransactionClient);
  expect(report).toMatchObject({
    averageOrderValue: 0, averageRating: null, previousRating: null, change: { revenue: null, orders: null, averageOrderValue: null },
    dailyRevenue: [{ date: Date.UTC(2026, 2, 1), revenue: 0 }],
  });
});
