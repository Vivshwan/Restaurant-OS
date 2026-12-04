import { z } from "zod";

const id = z.string().trim().min(1).max(128);
const unsignedPattern = /^\d{1,9}(?:\.\d{1,3})?$/;
const signedPattern = /^[+-]?\d{1,9}(?:\.\d{1,3})?$/;
const quantity = z.string().trim().regex(unsignedPattern, "Enter a quantity with up to 9 digits and 3 decimal places.");
export const positiveQuantity = quantity.refine((value) => Number(value) > 0, "Quantity must be greater than zero.");
const adjustmentQuantity = z.string().trim()
  .regex(signedPattern, "Enter a signed quantity with up to 9 digits and 3 decimal places.")
  .refine((value) => Number(value) !== 0, "Enter a quantity change other than zero.");

const itemDetails = z.object({
  name: z.string().trim().min(1, "Enter an ingredient name.").max(120),
  unit: z.string().trim().min(1, "Enter a unit.").max(32),
  lowStockThreshold: quantity,
});

export const inventoryMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), item: itemDetails.extend({ quantity }) }),
  z.object({ action: z.literal("update"), id, item: itemDetails }),
  z.object({ action: z.literal("delete"), id }),
  z.object({ action: z.literal("restock"), id, quantity: positiveQuantity }),
  z.object({ action: z.literal("adjust"), id, quantity: adjustmentQuantity, reason: z.string().trim().min(1, "Enter a reason for the adjustment.").max(500) }),
]);

export const movementCursorSchema = id.nullable();
export type InventoryMutation = z.infer<typeof inventoryMutationSchema>;
