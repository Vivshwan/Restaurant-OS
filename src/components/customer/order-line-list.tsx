import { Price } from "@/components/shared/price";
import type { displayOrderItem } from "@/lib/order-item-display";

export function OrderLineList({ items }: { items: ReturnType<typeof displayOrderItem>[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
          <div className="min-w-0 break-words">
            <p><span className="mr-2 text-muted-foreground">{item.quantity} ×</span>{item.name}</p>
            {item.choices && <p className="text-sm font-medium">{item.choices}</p>}
            {item.note && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.note}</p>}
          </div>
          <Price amount={Math.round(Number(item.unitPrice) * 100) * item.quantity / 100} className="shrink-0" />
        </li>
      ))}
    </ul>
  );
}
