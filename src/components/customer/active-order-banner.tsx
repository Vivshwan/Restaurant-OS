"use client";

import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { useOrderStatus } from "@/hooks/useOrderStatus";
import { getOrderStorageKey, getTableOrderPath, isTerminalOrderStatus, orderStatusLabels } from "@/lib/order-tracking";

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function ActiveOrderBanner({ restaurantId, tableId }: { restaurantId: string; tableId: string }) {
  const storageKey = getOrderStorageKey(restaurantId, tableId);
  const orderId = useSyncExternalStore(
    subscribeToStorage,
    () => {
      try {
        return window.localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const order = useOrderStatus({ orderId, restaurantId, tableId, immediate: true });

  if (!orderId || !order || isTerminalOrderStatus(order.status)) return null;

  return (
    <div className="mx-auto max-w-5xl px-5 pt-5 sm:px-8">
      <aside aria-label="Active table order"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-surface border border-border bg-success-subtle px-4 py-2"
      >
        <p className="flex items-center gap-2 text-sm font-semibold text-accent-text">
          <ReceiptText aria-hidden="true" className="size-5" />
          Order {orderStatusLabels[order.status].toLowerCase()}
        </p>
        <Button asChild variant="quiet" className="px-2 underline underline-offset-4">
          <Link href={getTableOrderPath(restaurantId, tableId, orderId)}>View your order</Link>
        </Button>
      </aside>
    </div>
  );
}
