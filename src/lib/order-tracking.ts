import { OrderStatus } from "@/generated/prisma/enums";

export const orderStatusLabels: Record<OrderStatus, string> = {
  PLACED: "Placed",
  PREPARING: "Preparing",
  SERVED: "Served",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export type OrderStatusSnapshot = {
  status: OrderStatus;
  updatedAt: string;
};

export function isTerminalOrderStatus(status: OrderStatus) {
  return status === OrderStatus.COMPLETED || status === OrderStatus.CANCELLED;
}

export function getOrderStorageKey(restaurantId: string, tableId: string) {
  return `restaurant-os:order:${JSON.stringify([restaurantId, tableId])}`;
}

export function getTableMenuPath(restaurantId: string, tableId: string) {
  return `/r/${encodeURIComponent(restaurantId)}/table/${encodeURIComponent(tableId)}`;
}

export function getTableOrderPath(restaurantId: string, tableId: string, orderId: string) {
  return `${getTableMenuPath(restaurantId, tableId)}/order/${encodeURIComponent(orderId)}`;
}

export function getOrderFeedbackPath(restaurantId: string, tableId: string, orderId: string) {
  return `${getTableOrderPath(restaurantId, tableId, orderId)}/feedback`;
}
