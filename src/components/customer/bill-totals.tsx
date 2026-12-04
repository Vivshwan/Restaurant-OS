import { Price } from "@/components/shared/price";

export function BillTotals({ subtotal, tax, total }: { subtotal: number; tax: number; total: number }) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex flex-wrap justify-between gap-x-3 text-muted-foreground"><dt>Subtotal</dt><dd><Price amount={subtotal} /></dd></div>
      <div className="flex flex-wrap justify-between gap-x-3 text-muted-foreground"><dt>Tax</dt><dd><Price amount={tax} /></dd></div>
      <div className="flex flex-wrap justify-between gap-x-3 border-t border-border pt-2 text-base font-semibold">
        <dt>Total</dt><dd><Price amount={total} /></dd>
      </div>
    </dl>
  );
}
