import { Check } from "lucide-react";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Order steps" className="flex shrink-0 items-center justify-center gap-3 border-b border-border bg-card px-3 py-3 text-xs font-semibold">
      {["Cart", "Review", "Order"].map((label, index) => {
        const step = index + 1;
        return (
          <Fragment key={label}>
            {index > 0 && <li aria-hidden="true" className="relative h-px w-5 shrink-0 bg-control-border">
              <span className={cn("motion-step-line absolute inset-0 origin-left bg-primary", current >= step ? "scale-x-100" : "scale-x-0")} />
            </li>}
            <li aria-current={current === step ? "step" : undefined} className={cn("flex items-center gap-1", current >= step ? "text-accent-text" : "text-muted-foreground")}>
              <span>{step} {label}</span>{current > step && <><Check aria-hidden="true" className="size-3.5" /><span className="sr-only"> complete</span></>}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
