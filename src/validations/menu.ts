import { z } from "zod";
import { positiveQuantity } from "@/validations/inventory";

const id = z.string().trim().min(1).max(128);
const money = z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Enter an amount with up to 10 digits and 2 decimal places.");

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name.").max(100),
  sortOrder: z.number().int().min(-2147483648).max(2147483647),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(1, "Enter an item name.").max(120),
  description: z.string().trim().min(1, "Enter a description.").max(1000),
  categoryId: id,
  price: z.string().trim().pipe(money),
  costPrice: z.string().trim().pipe(z.union([z.literal(""), money])).optional(),
  imageUrl: z.string().trim().max(2048).pipe(z.union([
    z.literal(""), z.url({ protocol: /^https?$/, error: "Enter an HTTP or HTTPS image URL." }),
  ])).optional(),
  isVeg: z.boolean(),
  isAvailable: z.boolean(),
  recipes: z.array(z.object({ inventoryItemId: id, quantityRequired: positiveQuantity })).refine(
    (entries) => new Set(entries.map(({ inventoryItemId }) => inventoryItemId)).size === entries.length,
    "Include each ingredient only once.",
  ).optional(),
});

export const menuMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("createCategory"), category: categorySchema }),
  z.object({ action: z.literal("updateCategory"), id, category: categorySchema }),
  z.object({ action: z.literal("deleteCategory"), id }),
  z.object({ action: z.literal("createItem"), item: menuItemSchema }),
  z.object({ action: z.literal("updateItem"), id, item: menuItemSchema }),
  z.object({ action: z.literal("deleteItem"), id }),
  z.object({ action: z.literal("setAvailability"), id, isAvailable: z.boolean() }),
]);

export type MenuMutation = z.infer<typeof menuMutationSchema>;
