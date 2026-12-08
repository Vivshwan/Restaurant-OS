import { z } from "zod";

export const insightPeriodSchema = z.enum(["WEEKLY", "MONTHLY"]);
export type InsightPeriodType = z.infer<typeof insightPeriodSchema>;
export const insightRequestSchema = z.strictObject({
  periodType: insightPeriodSchema,
  regenerate: z.boolean().optional().default(false),
});

const shortText = z.string().trim().min(1).max(300);
export const insightResponseSchema = z.strictObject({
  summary: z.string().trim().min(1).max(800),
  priorities: z.array(shortText).length(3),
  items: z.array(z.strictObject({
    itemName: z.string().min(1).max(120),
    problem: z.string().trim().min(1).max(800),
    suggestions: z.array(shortText).min(1).max(2),
  })).max(16),
});

const reasonSchema = z.enum(["HIGH_PRICE_LOW_SALES", "DECLINING", "LOW_MARGIN", "OUT_OF_STOCK_OFTEN"]);
export type InsightReason = z.infer<typeof reasonSchema>;
const rankedItem = z.object({ name: z.string(), unitsSold: z.number() });
const flaggedItem = rankedItem.extend({
  menuItemId: z.string(),
  category: z.string(),
  price: z.number(),
  categoryAveragePrice: z.number(),
  priceVsCategoryPercent: z.number().nullable(),
  revenue: z.number(),
  marginPercent: z.number().nullable(),
  previousUnitsSold: z.number(),
  unitsChangePercent: z.number().nullable(),
  isAvailable: z.boolean(),
  reasons: z.array(reasonSchema),
  problem: z.string(),
});
export const insightFactsVersion = 3;
export const insightFactsSchema = z.object({
  factsVersion: z.literal(insightFactsVersion),
  periodType: insightPeriodSchema,
  from: z.string(),
  to: z.string(),
  totalRevenue: z.number(),
  revenueChangePercent: z.number().nullable(),
  orderCount: z.number(),
  averageOrderValue: z.number(),
  averageRating: z.number().nullable(),
  reviewCount: z.number(),
  averageRatingTrend: z.object({
    previousAverage: z.number().nullable(),
    changeInStars: z.number().nullable(),
  }),
  complaintWords: z.array(z.object({ word: z.string(), reviewCount: z.number().int().positive() })).max(5),
  topItems: z.array(rankedItem),
  bottomItems: z.array(rankedItem),
  peakHours: z.array(z.object({ hour: z.number(), orders: z.number() })),
  flaggedItems: z.array(flaggedItem).max(8),
  flagNote: z.string().nullable(),
});
export type InsightFacts = z.infer<typeof insightFactsSchema>;
