import { z } from "zod";

export const MAX_ITEM_QUANTITY = 99;
export const MAX_ORDER_ITEMS = 100;
export const MAX_ORDER_NOTE_LENGTH = 240;
export const MAX_GUEST_NAME_LENGTH = 100;
export const MAX_GUEST_PHONE_LENGTH = 30;

const id = z.string().trim().min(1).max(128);
const tableScopeSchema = z.object({ restaurantId: id, tableId: id });
export const orderScopeSchema = tableScopeSchema.extend({ orderId: id });
export type OrderScope = z.infer<typeof orderScopeSchema>;

export function withinOrderLimits(items: { menuItemId: string; quantity: number }[]) {
  if (items.length > MAX_ORDER_ITEMS) return false;
  const quantities = new Map<string, number>();
  return items.every(({ menuItemId, quantity }) => {
    const total = (quantities.get(menuItemId) ?? 0) + quantity;
    quantities.set(menuItemId, total);
    return total <= MAX_ITEM_QUANTITY;
  });
}

export const orderSchema = tableScopeSchema.extend({
  items: z.array(z.object({
    menuItemId: id,
    quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
    note: z.string().max(MAX_ORDER_NOTE_LENGTH).trim().optional(),
  })).min(1).max(MAX_ORDER_ITEMS),
  guestName: z.string().trim().max(MAX_GUEST_NAME_LENGTH).optional(),
  guestPhone: z.string().trim().max(MAX_GUEST_PHONE_LENGTH).optional(),
}).refine(({ items }) => withinOrderLimits(items), `Order at most ${MAX_ITEM_QUANTITY} units of each item.`);

export type OrderInput = z.infer<typeof orderSchema>;
