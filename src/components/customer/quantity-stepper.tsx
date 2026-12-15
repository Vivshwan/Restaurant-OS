import { Minus, Plus } from "lucide-react";
import type { Ref } from "react";
import { QuantityValue } from "@/components/shared/motion";
import { Button } from "@/components/ui/button";
import { MAX_ITEM_QUANTITY } from "@/validations/order";

export function QuantityStepper({ name, quantity, onChange, canIncrease = true, minimum = 0, increaseRef }: {
  name: string;
  quantity: number;
  onChange: (quantity: number, byKeyboard: boolean) => void;
  canIncrease?: boolean;
  minimum?: number;
  increaseRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <div className="inline-flex shrink-0 items-center rounded-control border border-control-border bg-card text-accent-text">
      <Button
        type="button" variant="quiet" className="size-11 px-0 text-accent-text"
        disabled={quantity <= minimum}
        aria-label={`Decrease ${name} quantity`} onClick={(event) => onChange(quantity - 1, event.detail === 0)}
      >
        <Minus aria-hidden="true" className="size-4" />
      </Button>
      <output className="min-w-7 text-center text-sm font-semibold tabular-nums">
        <span className="sr-only">{name} quantity: </span><QuantityValue value={quantity} />
      </output>
      <Button
        type="button" variant="quiet" className="size-11 px-0 text-accent-text"
        ref={increaseRef}
        aria-label={`Increase ${name} quantity`} onClick={(event) => onChange(quantity + 1, event.detail === 0)}
        disabled={!canIncrease || quantity >= MAX_ITEM_QUANTITY}
      >
        <Plus aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
