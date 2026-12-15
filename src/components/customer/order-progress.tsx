"use client";

import { Check, ChefHat, CircleX, ClipboardList, Hourglass, Utensils } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useEffect, useRef } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { features } from "@/config/features";
import { OrderStatus } from "@/generated/prisma/enums";
import { useOrderStatus } from "@/hooks/useOrderStatus";
import { isTerminalOrderStatus, orderStatusLabels, type OrderStatusSnapshot } from "@/lib/order-tracking";
import { cn } from "@/lib/utils";

const steps = [
  { status: OrderStatus.PLACED, icon: ClipboardList, description: "Your order is placed." },
  { status: OrderStatus.PREPARING, icon: ChefHat, description: "The kitchen is preparing your order." },
  { status: OrderStatus.SERVED, icon: Utensils, description: "Your food is served." },
] as const;

export function OrderProgress({ orderId, restaurantId, tableId, initial, prepMinutes }: {
  orderId: string;
  restaurantId: string;
  tableId: string;
  initial: OrderStatusSnapshot;
  prepMinutes?: number;
}) {
  const router = useRouter();
  const initialIsTerminal = isTerminalOrderStatus(initial.status);
  const live = useOrderStatus({ orderId, restaurantId, tableId, enabled: !initialIsTerminal });
  const current = initialIsTerminal ? initial : live ?? initial;
  const lastPolledRevision = useRef<string>(undefined);
  const polledRevision = live?.updatedAt;

  useEffect(() => {
    // An appended item can change the order totals without changing the status.
    if (!polledRevision || polledRevision === lastPolledRevision.current) return;
    lastPolledRevision.current = polledRevision;
    if (polledRevision !== initial.updatedAt) router.refresh();
  }, [polledRevision, initial.updatedAt, router]);

  const isCompleted = current.status === OrderStatus.COMPLETED;
  const isCancelled = current.status === OrderStatus.CANCELLED;
  const previousStatus = useRef(initial.status);
  useEffect(() => {
    if (previousStatus.current === current.status) return;
    previousStatus.current = current.status;
    if (current.status === OrderStatus.PREPARING) toast.success("Your order is being prepared");
  }, [current.status]);
  const currentStep = steps.findIndex(({ status }) => status === current.status);

  return (
    <Card aria-labelledby="order-status-title" className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="order-status-title" className="font-semibold">Order status</h2>
        <StatusBadge label={orderStatusLabels[current.status]} tone={isCancelled ? "danger" : isCompleted ? "success" : "info"} />
      </div>
      <p role="status" aria-atomic="true" className="rounded-control border border-border bg-warning-subtle px-3 py-2 text-sm">
        {isCancelled
          ? <><CircleX aria-hidden="true" className="mr-1.5 inline size-4 align-text-bottom text-destructive" />This order was cancelled.</>
          : isCompleted ? "This order is complete." : steps[currentStep]?.description}
      </p>
      {features.prepEstimate && prepMinutes !== undefined && prepMinutes > 0 && currentStep >= 0 && currentStep < 2 && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Hourglass aria-hidden="true" className="size-4 text-accent-text" />Estimated time {prepMinutes} min
        </p>
      )}
      {!isCancelled && (
        <div className="relative">
          <div aria-hidden="true" className="absolute inset-x-1/6 top-5 border-t border-control-border" />
          <div aria-hidden="true" className="motion-step-line absolute inset-x-1/6 top-5 h-px origin-left bg-primary"
            style={{ transform: "scaleX(" + (isCompleted ? 1 : Math.max(0, currentStep) / (steps.length - 1)) + ")" }} />
          <ol className="relative grid grid-cols-3 text-center text-sm">
            {steps.map(({ status, icon: Icon }, index) => {
              const reached = isCompleted || index <= currentStep;
              const done = isCompleted || index < currentStep;
              return (
                <li key={status} aria-current={current.status === status ? "step" : undefined} className="space-y-1.5">
                  <span aria-hidden="true" className={cn(
                    "relative mx-auto grid size-10 place-items-center rounded-full border bg-card",
                    current.status === OrderStatus.PREPARING && status === OrderStatus.PREPARING && "motion-current-step",
                    reached ? "border-primary bg-primary text-primary-foreground" : "border-control-border text-muted-foreground",
                  )}>
                    {done ? <Check className="size-4" /> : <Icon className="size-4" />}
                  </span>
                  <span className={reached ? "font-semibold" : "text-muted-foreground"}>{orderStatusLabels[status]}</span>
                  {done && <span className="sr-only">, complete</span>}
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {live === null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-muted px-3 py-2">
          <p className="text-sm text-muted-foreground">Live tracking is unavailable. Reload to try again.</p>
          <Button type="button" variant="secondary" onClick={() => window.location.reload()}>Reload order</Button>
        </div>
      )}
    </Card>
  );
}
