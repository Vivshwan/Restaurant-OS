import { Price } from "@/components/shared/price";

export function BillTotals({ subtotal, tax, total, taxPercent, discount }: {
  subtotal: number; tax: number; total: number; taxPercent?: number; discount?: number;
}) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex flex-wrap justify-between gap-x-3 text-muted-foreground"><dt>Subtotal</dt><dd><Price amount={subtotal} /></dd></div>
      {discount !== undefined && <div className="flex flex-wrap justify-between gap-x-3 text-success"><dt>Discounts</dt><dd>−<Price amount={discount} /></dd></div>}
      <div className="flex flex-wrap justify-between gap-x-3 text-muted-foreground"><dt>{taxPercent === undefined ? "Tax" : `Taxes (${taxPercent}%)`}</dt><dd><Price amount={tax} /></dd></div>
      <div className="flex flex-wrap justify-between gap-x-3 border-t border-border pt-2 text-base font-semibold">
        <dt>Grand total</dt><dd className="text-accent-text"><Price amount={total} /></dd>
      </div>
    </dl>
  );
}
