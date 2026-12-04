"use client";

import { Check, ChefHat, CircleX, ClipboardList, Utensils } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OrderStatus } from "@/generated/prisma/enums";
import { useOrderStatus } from "@/hooks/useOrderStatus";
import { isTerminalOrderStatus, orderStatusLabels, type OrderStatusSnapshot } from "@/lib/order-tracking";
import { cn } from "@/lib/utils";

const steps = [
  { status: OrderStatus.PLACED, icon: ClipboardList, description: "The kitchen has your order." },
  { status: OrderStatus.PREPARING, icon: ChefHat, description: "The kitchen is preparing your dishes." },
  { status: OrderStatus.SERVED, icon: Utensils, description: "Your dishes have been served." },
] as const;

export function OrderProgress({ orderId, restaurantId, tableId, initial }: {
  orderId: string;
  restaurantId: string;
  tableId: string;
  initial: OrderStatusSnapshot;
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
  const currentStep = steps.findIndex(({ status }) => status === current.status);

  return (
    <Card aria-labelledby="order-status-title" className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="order-status-title" className="font-display text-section text-primary">Order status</h2>
        <StatusBadge label={orderStatusLabels[current.status]} tone={isCancelled ? "danger" : isCompleted ? "success" : "info"} />
      </div>
      <p role="status" aria-atomic="true" className="border-y border-border py-3 text-sm text-muted-foreground">
        {isCancelled
          ? <><CircleX aria-hidden="true" className="mr-1.5 inline size-4 align-text-bottom text-destructive" />This order was cancelled.</>
          : isCompleted ? "This order is complete." : steps[currentStep]?.description}
      </p>
      {!isCancelled && (
        <div className="relative">
          <div aria-hidden="true" className="absolute inset-x-1/6 top-5 border-t border-control-border" />
          <ol className="relative grid grid-cols-3 text-center text-sm">
            {steps.map(({ status, icon: Icon }, index) => {
              const reached = isCompleted || index <= currentStep;
              const done = isCompleted || index < currentStep;
              return (
                <li key={status} aria-current={current.status === status ? "step" : undefined} className="space-y-1.5">
                  <span aria-hidden="true" className={cn(
                    "mx-auto grid size-10 place-items-center rounded-full border bg-card",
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
