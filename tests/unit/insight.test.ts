import { expect, test, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { getInsightFeedbackSummary } from "@/services/feedback-admin.service";
import { computeFacts } from "@/services/insight.service";
import { getReportItemSales, getSalesReport } from "@/services/report.service";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/services/feedback-admin.service", () => ({ getInsightFeedbackSummary: vi.fn() }));
vi.mock("@/services/report.service", () => ({ getReportItemSales: vi.fn(), getSalesReport: vi.fn() }));

type CatalogItem = {
  name: string; category: string; price: number; units: number; cost?: number; prior?: number;
  defaultPrice?: number; salePrice?: number; isArchived?: boolean;
};

function summarize(catalog: CatalogItem[]) {
  const menu = catalog.map(({ name, category, price, cost, defaultPrice, isArchived = false }) => ({
    id: name, categoryId: category, price: new Prisma.Decimal(price),
    costPrice: cost === undefined ? null : new Prisma.Decimal(cost), isAvailable: true, stockUnavailable: false,
    isArchived, category: { isArchived: false },
    variants: defaultPrice === undefined ? [] : [{ price: new Prisma.Decimal(defaultPrice) }],
  }));
  const items = catalog.map(({ name, category, price, units, salePrice }) => ({
    id: name, name, category, units, revenue: String(units * (salePrice ?? price)), estimatedProfit: null,
  }));
  vi.mocked(getSalesReport).mockResolvedValue({
    revenue: 110, orders: 10, averageOrderValue: 11, change: { revenue: 10, orders: 0, averageOrderValue: 10 },
    averageRating: null, previousRating: null, feedbackCount: 0, dailyRevenue: [], hourlyOrders: [],
    topItems: [], bottomItems: [], items, categories: [],
  });
  vi.mocked(getReportItemSales).mockResolvedValue({
    items: items.map((item, index) => ({ ...item, units: catalog[index].prior ?? item.units })), categories: [],
  });
  vi.mocked(getInsightFeedbackSummary).mockResolvedValue({ previousAverage: null, average: null, complaintWords: [] });
  const db = { menuItem: { findMany: vi.fn().mockResolvedValue(menu) } } as unknown as Prisma.TransactionClient;

  return computeFacts("restaurant", "WEEKLY", new Date("2026-03-02T18:30:00Z"), new Date("2026-03-09T18:30:00Z"), db);
}

test("flags high-priced low sellers, steep declines, and low margins while respecting their boundaries", async () => {
  const facts = await summarize([
    { name: "Premium slow seller", category: "Specials", price: 160, units: 1 },
    { name: "Regular special", category: "Specials", price: 100, units: 10 },
    { name: "Exactly twenty percent above", category: "Sides", price: 120, units: 1 },
    { name: "Other side", category: "Sides", price: 80, units: 8 },
    { name: "Premium bestseller", category: "Drinks", price: 160, units: 30 },
    { name: "House drink", category: "Drinks", price: 100, units: 15 },
    { name: "Steep decline", category: "Mains", price: 100, units: 6, prior: 10 },
    { name: "Exactly thirty percent down", category: "Mains", price: 100, units: 7, prior: 10 },
    { name: "Small baseline", category: "Mains", price: 100, units: 0, prior: 4 },
    { name: "Low margin", category: "Mains", price: 100, units: 4, cost: 80 },
    { name: "Exactly twenty-five percent margin", category: "Mains", price: 100, units: 8, cost: 75 },
  ]);

  expect(Object.fromEntries(facts.flaggedItems.map(({ name, reasons }) => [name, reasons]))).toEqual({
    "Premium slow seller": ["HIGH_PRICE_LOW_SALES"],
    "Steep decline": ["DECLINING"],
    "Low margin": ["LOW_MARGIN"],
  });
  expect(facts.flaggedItems).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: "Premium slow seller", priceVsCategoryPercent: 23.08, unitsSold: 1 }),
    expect.objectContaining({ name: "Steep decline", unitsChangePercent: -40 }),
    expect.objectContaining({ name: "Low margin", marginPercent: 20 }),
  ]));
});

test("uses default variant prices for category comparisons and only flags archived items with period sales", async () => {
  const facts = await summarize([
    { name: "Pizza", category: "Mains", price: 8, defaultPrice: 16, salePrice: 40, units: 1 },
    { name: "Pasta", category: "Mains", price: 8, units: 10 },
    { name: "Archived with sales", category: "Sides", price: 10, units: 1, prior: 10, isArchived: true },
    { name: "Archived without sales", category: "Sides", price: 10, units: 0, prior: 10, isArchived: true },
  ]);
  expect(facts.flaggedItems).toEqual([
    expect.objectContaining({ name: "Archived with sales", reasons: ["DECLINING"] }),
    expect.objectContaining({ name: "Pizza", price: 16, categoryAveragePrice: 12, revenue: 40 }),
  ]);
});

// Known production issue. Binary floating-point comparisons can misclassify exact thresholds.
test.fails("a fractional price exactly twenty percent above category average is not flagged", async () => {
  const facts = await summarize([
    { name: "First side", category: "Sides", price: 1.23, units: 1 },
    { name: "Second side", category: "Sides", price: 0.82, units: 2 },
  ]);
  expect(facts.flaggedItems).toEqual([]);
});

test.fails("an exact twenty-five percent margin at a fractional price is not flagged", async () => {
  const facts = await summarize([{ name: "Side", category: "Sides", price: 1.16, units: 1, cost: 0.87 }]);
  expect(facts.flaggedItems).toEqual([]);
});
