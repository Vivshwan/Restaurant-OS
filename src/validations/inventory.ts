import { z } from "zod";
import { inventoryBaseUnitSchema, parseInventoryQuantity } from "@/lib/inventory-units";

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
  unit: inventoryBaseUnitSchema,
  lowStockThreshold: quantity,
  category: z.string().trim().min(1).max(80).optional(),
  unitCost: z.string().trim().regex(/^\d{1,10}(?:\.\d{1,6})?$/).optional(),
  reorderQuantity: positiveQuantity.nullable().optional(),
  supplierName: z.string().trim().min(1).max(120).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const inventoryMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), item: itemDetails.extend({ quantity }) }),
  z.object({ action: z.literal("update"), id, item: itemDetails }),
  z.object({ action: z.literal("delete"), id }),
  z.object({ action: z.literal("archive"), id }),
  z.object({ action: z.literal("restore"), id }),
  z.object({ action: z.literal("restock"), id, quantity: positiveQuantity }),
  z.object({ action: z.literal("adjust"), id, quantity: adjustmentQuantity, reason: z.string().trim().min(1, "Enter a reason for the adjustment.").max(500) }),
]);

export const movementCursorSchema = id.nullable();
export type InventoryMutation = z.infer<typeof inventoryMutationSchema>;

const note = z.string().trim().min(1).max(500);
const measured = z.string().max(40).transform((input, context) => {
  try {
    return { ...parseInventoryQuantity(input), unitsPerInputUnit: /(?:kg|(^|[\d\s])l)$/i.test(input.trim()) ? 1000 : 1 };
  } catch {
    context.addIssue({ code: "custom", message: "Enter a quantity with a unit (g, kg, ml, l or pcs)." });
    return z.NEVER;
  }
});
const positiveMeasured = measured.refine(({ quantity }) => quantity > 0, "Quantity must be positive.");
const amount = z.string().trim().regex(/^\d{1,10}(?:\.\d{1,6})?$/);
const itemLine = z.object({ id, quantity: positiveMeasured });
const receiptLine = itemLine.extend({ totalCost: amount.optional(), unitCost: amount.optional() })
  .refine(({ totalCost, unitCost }) => (totalCost === undefined) !== (unitCost === undefined), "Enter one cost per line.");
const countLine = z.object({ id, quantity: measured.refine(({ quantity }) => quantity >= 0, "Count cannot be negative."), note: note.optional() });
const uniqueLines = (lines: { id: string }[]) => new Set(lines.map((line) => line.id)).size === lines.length;
export const wastageReasons = ["Spoilage", "Expired", "Spilled or dropped", "Wrong order", "Staff meal", "Quality issue", "Other"] as const;
export const inventoryOperationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("purchase"), supplier: z.string().trim().min(1).max(120),
    invoiceNumber: z.string().trim().min(1).max(120), invoiceDate: z.iso.date(),
    lines: z.array(receiptLine).min(1).max(100).refine(uniqueLines, "List each ingredient once.") }),
  z.object({ action: z.literal("count"), lines: z.array(countLine).min(1).max(100).refine(uniqueLines, "List each ingredient once.") }),
  z.object({ action: z.literal("adjustment"), id, quantity: measured.refine(({ quantity }) => quantity !== 0), reason: note }),
  z.object({ action: z.literal("wastage"), ...itemLine.shape, reason: z.enum(wastageReasons), note: note.optional() }),
]);
export type InventoryOperation = z.infer<typeof inventoryOperationSchema>;

const ingredient = z.object({ inventoryItemId: id, quantity: positiveQuantity });
const uniqueIngredients = (lines: { inventoryItemId: string }[]) =>
  new Set(lines.map((line) => line.inventoryItemId)).size === lines.length;
const component = z.object({ componentMenuItemId: id, componentVariantId: id.nullable().default(null), quantity: positiveQuantity });
export const inventoryMappingSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("recipe"), id, lines: z.array(ingredient).max(40).refine(uniqueIngredients, "Duplicate ingredient.") }),
  z.object({ action: z.literal("modifier"), id, lines: z.array(ingredient.extend({
    scalesWithVariant: z.boolean().default(false),
  })).max(40).refine(uniqueIngredients, "Duplicate ingredient.") }),
  z.object({ action: z.literal("combo"), id, lines: z.array(component).max(20).refine((lines) =>
    new Set(lines.map((line) => JSON.stringify([line.componentMenuItemId, line.componentVariantId]))).size === lines.length,
  "Duplicate combo component.") }),
]);
export type InventoryMapping = z.infer<typeof inventoryMappingSchema>;
