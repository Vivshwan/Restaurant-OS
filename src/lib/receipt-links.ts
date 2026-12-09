import { getTableOrderPath } from "@/lib/order-tracking";

export type ReceiptScope = { restaurantId: string; tableId: string; orderId: string };

export function customerReceiptPath({ restaurantId, tableId, orderId }: ReceiptScope) {
  return `${getTableOrderPath(restaurantId, tableId, orderId)}/receipt`;
}

export function adminReceiptPath(orderId: string) {
  return `/admin/orders/${encodeURIComponent(orderId)}/receipt`;
}
