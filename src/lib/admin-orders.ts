import { OrderStatus } from "@/generated/prisma/enums";

export const activeOrderStatuses = [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.SERVED] as const;

export const orderStatusLabels = {
  PLACED: "Placed",
  PREPARING: "Preparing",
  SERVED: "Served",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} satisfies Record<OrderStatus, string>;

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

export function formatAdminOrderDate(date: string) {
  return dateFormatter.format(new Date(date));
}
