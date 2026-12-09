import type { Prisma, Role } from "@/generated/prisma/client";
import type { OrderScope } from "@/validations/order";

export type OrderViewer = { id: string; role: Role } | null | undefined;

export function orderAccessWhere({ orderId, restaurantId, tableId }: OrderScope, viewer: OrderViewer) {
  const access: Prisma.OrderWhereInput[] = [{ userId: null }];
  if (viewer?.id) {
    access.push({ userId: viewer.id });
    if (viewer.role === "ADMIN") access.push({ restaurant: { ownerId: viewer.id, owner: { role: "ADMIN" } } });
  }
  return { id: orderId, restaurantId, tableId, OR: access } satisfies Prisma.OrderWhereUniqueInput;
}
