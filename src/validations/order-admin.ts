import { z } from "zod";
import { OrderStatus } from "@/generated/prisma/enums";

export const orderStatusUpdateSchema = z.object({
  status: z.enum([OrderStatus.PREPARING, OrderStatus.SERVED, OrderStatus.CANCELLED]),
  stockAction: z.enum(["RESTORE", "WASTE"]).optional(),
}).refine(({ status, stockAction }) => !stockAction || status === "CANCELLED", "Choose a stock action only when cancelling.");

export const cashPaymentSchema = z.object({
  total: z.string().regex(/^\d{1,10}\.\d{2}$/, "The bill total is invalid."),
});

export const orderHistoryFiltersSchema = z.object({
  page: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).catch(1),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  status: z.enum(OrderStatus).optional().catch(undefined),
  table: z.string().trim().min(1).max(128).optional().catch(undefined),
  q: z.string().trim().min(1).max(128).optional().catch(undefined),
  order: z.string().trim().min(1).max(128).optional().catch(undefined),
});

export type OrderHistoryFilters = z.infer<typeof orderHistoryFiltersSchema>;
