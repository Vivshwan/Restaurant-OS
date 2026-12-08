import { z } from "zod";
import { positiveQuantity } from "@/validations/inventory";

const id = z.string().trim().min(1).max(128);
const money = z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Enter an amount with up to 10 digits and 2 decimal places.");
const sortOrder = z.number().int().min(-2147483648).max(2147483647);
const selectionCount = z.number().int().min(0).max(2147483647);
const imageUrl = z.string().trim().max(2048).pipe(z.union([
  z.literal(""), z.url({ protocol: /^https?$/, error: "Enter an HTTP or HTTPS image URL." }),
]));

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name.").max(100),
  sortOrder,
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(1, "Enter an item name.").max(120),
  description: z.string().trim().min(1, "Enter a description.").max(1000),
  categoryId: id,
  price: z.string().trim().pipe(money),
  costPrice: z.string().trim().pipe(z.union([z.literal(""), money])).optional(),
  imageUrl: imageUrl.optional(),
  isVeg: z.boolean(),
  isAvailable: z.boolean(),
  badge: z.string().trim().max(40).optional(),
  recipes: z.array(z.object({ inventoryItemId: id, quantityRequired: positiveQuantity })).refine(
    (entries) => new Set(entries.map(({ inventoryItemId }) => inventoryItemId)).size === entries.length,
    "Include each ingredient only once.",
  ).optional(),
});

const variantSchema = z.object({
  name: z.string().trim().min(1, "Enter a size name.").max(120),
  price: z.string().trim().pipe(money),
  costPrice: z.string().trim().pipe(z.union([z.literal(""), money])),
  portionFactor: z.string().trim().regex(/^\d{1,9}(?:\.\d{1,3})?$/, "Enter a portion factor with up to 9 digits and 3 decimal places.")
    .refine((value) => Number(value) > 0, "The portion factor must be greater than zero."),
  isDefault: z.boolean(),
  isAvailable: z.boolean(),
  sortOrder,
});

const groupSchema = z.object({
  name: z.string().trim().min(1, "Enter a group name.").max(120),
  selectionType: z.enum(["SINGLE", "MULTIPLE"]),
  isRequired: z.boolean(),
  minSelect: selectionCount,
  maxSelect: selectionCount.nullable(),
  sortOrder,
}).superRefine((group, ctx) => {
  const minimum = Math.max(group.minSelect, Number(group.isRequired));
  const max = Math.min(group.maxSelect ?? Infinity, group.selectionType === "SINGLE" ? 1 : Infinity);
  if (minimum > max) ctx.addIssue({ code: "custom", path: ["minSelect"], message: "The minimum selections exceed the maximum." });
  if (group.selectionType === "SINGLE" && group.maxSelect !== null && group.maxSelect > 1) {
    ctx.addIssue({ code: "custom", path: ["maxSelect"], message: "Single choice groups allow at most one selection." });
  }
});

const optionSchema = z.object({
  name: z.string().trim().min(1, "Enter an option name.").max(120),
  priceDelta: z.string().trim().regex(/^-?\d{1,10}(?:\.\d{1,2})?$/, "Enter a price adjustment with up to 10 digits and 2 decimal places."),
  isVeg: z.boolean(),
  isAvailable: z.boolean(),
  sortOrder,
});

export const menuMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("createCategory"), category: categorySchema }),
  z.object({ action: z.literal("updateCategory"), id, category: categorySchema }),
  z.object({ action: z.literal("deleteCategory"), id, itemIds: z.array(id).min(1).optional() }),
  z.object({ action: z.literal("archiveCategory"), id }),
  z.object({ action: z.literal("restoreCategory"), id }),
  z.object({ action: z.literal("createItem"), item: menuItemSchema }),
  z.object({ action: z.literal("updateItem"), id, item: menuItemSchema }),
  z.object({ action: z.literal("setItemImage"), id, imageUrl }),
  z.object({ action: z.literal("deleteItem"), id }),
  z.object({ action: z.literal("archiveItem"), id }),
  z.object({ action: z.literal("restoreItem"), id }),
  z.object({ action: z.literal("setAvailability"), id, isAvailable: z.boolean() }),
  z.object({ action: z.literal("saveVariant"), menuItemId: id, id: id.optional(), variant: variantSchema }),
  z.object({ action: z.literal("deleteVariant"), menuItemId: id, id }),
  z.object({ action: z.literal("saveModifierGroup"), id: id.optional(), group: groupSchema }),
  z.object({ action: z.literal("archiveModifierGroup"), id }),
  z.object({ action: z.literal("restoreModifierGroup"), id }),
  z.object({ action: z.literal("deleteModifierGroup"), id }),
  z.object({ action: z.literal("saveModifierOption"), groupId: id, id: id.optional(), option: optionSchema }),
  z.object({ action: z.literal("archiveModifierOption"), groupId: id, id }),
  z.object({ action: z.literal("restoreModifierOption"), groupId: id, id }),
  z.object({ action: z.literal("deleteModifierOption"), groupId: id, id }),
  z.object({ action: z.literal("attachModifierGroup"), menuItemId: id, groupId: id }),
  z.object({ action: z.literal("detachModifierGroup"), menuItemId: id, groupId: id }),
]);

export type MenuMutation = z.infer<typeof menuMutationSchema>;
