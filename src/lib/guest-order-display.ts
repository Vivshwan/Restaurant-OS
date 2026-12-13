import { dishImageSrc } from "@/lib/dish-image";
import { displayOrderItem, orderItemDisplayQuery } from "@/lib/order-item-display";
import type { Prisma } from "@/generated/prisma/client";

export const guestOrderItemsQuery = {
  ...orderItemDisplayQuery,
  select: {
    ...orderItemDisplayQuery.select,
    menuItem: { select: { id: true, name: true, imageUrl: true, updatedAt: true } },
  },
} satisfies Prisma.Order$itemsArgs;

export function displayGuestOrderItem(item: Prisma.OrderItemGetPayload<typeof guestOrderItemsQuery>) {
  return { ...displayOrderItem(item), imageUrl: dishImageSrc(item.menuItem) };
}

export function paymentProviderLabel(provider: string) {
  if (provider === "cash") return "Cash at counter";
  if (provider === "razorpay") return "Razorpay";
  return provider;
}
