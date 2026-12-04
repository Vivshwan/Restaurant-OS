"use client";

import { useEffect, useState } from "react";
import { isTerminalOrderStatus, type OrderStatusSnapshot } from "@/lib/order-tracking";

const POLL_INTERVAL = 5000;

type PollOptions = {
  orderId: string | null;
  restaurantId: string;
  tableId: string;
  immediate?: boolean;
  enabled?: boolean;
};

export function useOrderStatus({ orderId, restaurantId, tableId, immediate = false, enabled = true }: PollOptions) {
  const key = JSON.stringify([restaurantId, tableId, orderId]);
  const [reading, setReading] = useState<{ key: string; snapshot: OrderStatusSnapshot | null }>();

  useEffect(() => {
    if (!orderId || !enabled) return;

    const controller = new AbortController();
    const query = new URLSearchParams({ restaurantId, tableId });
    const path = `/api/orders/${encodeURIComponent(orderId)}/status?${query}`;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const response = await fetch(path, { cache: "no-store", signal: controller.signal });
        if (response.status === 404) {
          if (!controller.signal.aborted) setReading({ key, snapshot: null });
          return;
        }

        if (response.ok) {
          const result = await response.json() as { success: boolean; data?: OrderStatusSnapshot };
          if (controller.signal.aborted) return;
          if (result.success && result.data) {
            setReading({ key, snapshot: result.data });
            if (isTerminalOrderStatus(result.data.status)) return;
          }
        }
      } catch {
        // Keep the last reading and retry after a temporary network failure.
      }

      if (!controller.signal.aborted) timer = setTimeout(poll, POLL_INTERVAL);
    }

    timer = setTimeout(poll, immediate ? 0 : POLL_INTERVAL);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [enabled, immediate, key, orderId, restaurantId, tableId]);

  return reading?.key === key ? reading.snapshot : undefined;
}
