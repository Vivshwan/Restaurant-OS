"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { CardSkeleton } from "@/components/shared/skeleton";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatAdminOrderDate } from "@/lib/admin-orders";
import type { AdminInventoryItem, StockMovementPage } from "@/services/inventory-admin.service";

const movementLabels = {
  RESTOCK: "Restock",
  ORDER_DEDUCTION: "Order deduction",
  MANUAL_ADJUSTMENT: "Manual adjustment",
};

function MovementList({ item }: { item: AdminInventoryItem }) {
  const [history, setHistory] = useState<StockMovementPage | null>(null);
  const [pending, setPending] = useState(true);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (cursor?: string | null) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const path = `/api/admin/inventory/${encodeURIComponent(item.id)}/movements`;
    try {
      const response = await fetch(cursor ? `${path}?before=${encodeURIComponent(cursor)}` : path, {
        cache: "no-store", signal: controller.signal,
      });
      if (!response.ok) throw new Error("Could not load stock movements.");
      const result = await response.json() as { success: true; data: StockMovementPage } | { success: false };
      if (!result.success) throw new Error("Could not load stock movements.");
      if (controller.signal.aborted) return;
      setHistory((current) => ({
        ...result.data,
        movements: [...(cursor ? current?.movements ?? [] : []), ...result.data.movements],
      }));
      setFailed(false);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }, [item.id]);

  useEffect(() => {
    const start = window.setTimeout(() => void load(), 0);
    return () => {
      window.clearTimeout(start);
      request.current?.abort();
    };
  }, [load]);

  return (
    <div className="space-y-4">
      {pending && !history && <CardSkeleton label="Loading stock movements" />}
      {!pending && history?.movements.length === 0 && <EmptyState title="No stock movements yet" description="Restocks, adjustments and order deductions will appear here." />}
      {!!history?.movements.length && (
        <ol className="divide-y divide-border border-y border-border">
          {history.movements.map((movement) => (
            <li key={movement.id} className="space-y-1 py-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 font-medium">
                <span>{movementLabels[movement.type]}</span>
                <span className="tabular-nums">
                  {Number(movement.quantityChange) > 0 ? "+" : ""}{movement.quantityChange} {item.unit}
                </span>
              </div>
              <time dateTime={movement.createdAt} className="text-xs text-muted-foreground">{formatAdminOrderDate(movement.createdAt)}</time>
              {movement.reason && <p className="whitespace-pre-wrap break-words text-muted-foreground">{movement.reason}</p>}
            </li>
          ))}
        </ol>
      )}
      {failed && <p className="text-sm text-destructive" role="status">Could not load stock movements.</p>}
      {(history?.nextCursor || failed) && (
        <Button type="button" variant="outline" disabled={pending} onClick={() => {
          setPending(true);
          void load(history?.nextCursor);
        }}>
          {pending ? "Loading…" : failed ? "Retry" : "Load older movements"}
        </Button>
      )}
    </div>
  );
}

export function InventoryMovements({ item }: { item: AdminInventoryItem }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button type="button" variant="secondary" className="h-9"
        aria-label={`Movement history for ${item.name}`}>History</Button></SheetTrigger>
      <SheetContent className="max-w-lg">
        <SheetHeader>
          <SheetTitle>Stock movements</SheetTitle>
          <SheetDescription className="wrap-break-word">{item.name} · {item.unit}</SheetDescription>
        </SheetHeader>
        <div className="p-5">{open && <MovementList item={item} />}</div>
      </SheetContent>
    </Sheet>
  );
}
