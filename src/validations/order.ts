import { z } from "zod";

export const MAX_ITEM_QUANTITY = 99;
export const MAX_ORDER_ITEMS = 100;
export const MAX_ORDER_NOTE_LENGTH = 240;
export const MAX_GUEST_NAME_LENGTH = 100;
export const MAX_GUEST_PHONE_LENGTH = 30;

export function modifierLimits(group: {
  isRequired: boolean; minSelect: number; maxSelect: number | null; selectionType: "SINGLE" | "MULTIPLE";
}) {
  return {
    minimum: Math.max(group.minSelect, Number(group.isRequired)),
    maximum: Math.min(group.maxSelect ?? Infinity, group.selectionType === "SINGLE" ? 1 : Infinity),
  };
}

const id = z.string().trim().min(1).max(128);
const tableScopeSchema = z.object({ restaurantId: id, tableId: id });
export const orderScopeSchema = tableScopeSchema.extend({ orderId: id });
export type OrderScope = z.infer<typeof orderScopeSchema>;

const quantity = z.number().int().min(1).max(MAX_ITEM_QUANTITY);
export const billLinesSchema = z.array(z.object({ quantity })).min(1).max(MAX_ORDER_ITEMS);

export const orderSchema = tableScopeSchema.extend({
  items: z.array(z.object({
    menuItemId: id,
    variantId: id.optional(),
    optionIds: z.array(id).default([]),
    quantity,
    note: z.string().max(MAX_ORDER_NOTE_LENGTH).trim().optional(),
  })).min(1).max(MAX_ORDER_ITEMS),
  guestName: z.string().trim().max(MAX_GUEST_NAME_LENGTH).optional(),
  guestPhone: z.string().trim().max(MAX_GUEST_PHONE_LENGTH).optional(),
});

export type OrderInput = z.infer<typeof orderSchema>;
