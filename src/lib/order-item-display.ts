import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";

export const orderItemDisplaySelect = {
  id: true, quantity: true, note: true, unitPrice: true, itemName: true, variantName: true, selectedOptions: true,
  menuItem: { select: { name: true } },
} satisfies Prisma.OrderItemSelect;

export const orderItemDisplayQuery = {
  orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  select: orderItemDisplaySelect,
} satisfies Prisma.Order$itemsArgs;

const optionName = z.object({ name: z.string().min(1) });

export function orderOptionNames(selectedOptions: unknown) {
  return Array.isArray(selectedOptions) ? selectedOptions.flatMap((value) => {
    const option = optionName.safeParse(value);
    return option.success ? [option.data.name] : [];
  }) : [];
}

export function orderChoices(variantName: string | null | undefined, selectedOptions: unknown) {
  return [variantName, orderOptionNames(selectedOptions).join(", ")].filter(Boolean).join(" · ");
}

export function displayOrderItem(item: Prisma.OrderItemGetPayload<{ select: typeof orderItemDisplaySelect }>) {
  return {
    id: item.id, name: item.itemName ?? item.menuItem.name, quantity: item.quantity,
    note: item.note, unitPrice: item.unitPrice.toFixed(2), choices: orderChoices(item.variantName, item.selectedOptions),
  };
}
