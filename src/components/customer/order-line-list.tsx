import { DishImage } from "@/components/customer/dish-image";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import type { displayOrderItem } from "@/lib/order-item-display";

export function OrderLineList({ items }: { items: (ReturnType<typeof displayOrderItem> & { imageUrl: string | null })[] }) {
  if (!items.length) return <EmptyState title="No items on this order" />;

  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-2.5 py-2 first:pt-0">
          <DishImage src={item.imageUrl} thumbnail />
          <div className="min-w-0 flex-1 wrap-break-word text-sm">
            <p className="font-semibold"><span className="mr-1 text-muted-foreground">{item.quantity} ×</span>{item.name}</p>
            {item.choices && <p className="text-xs text-muted-foreground">{item.choices}</p>}
            {item.note && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{item.note}</p>}
          </div>
          <Price amount={Math.round(Number(item.unitPrice) * 100) * item.quantity / 100} className="shrink-0 text-sm" />
        </li>
      ))}
    </ul>
  );
}
