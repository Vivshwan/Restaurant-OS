"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ConfirmAdminAction } from "@/components/admin/confirm-admin-action";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import { useAdminPolling } from "@/hooks/useAdminPolling";
import { activeOrderStatuses, formatAdminOrderDate, orderStatusLabels } from "@/lib/admin-orders";
import { cn } from "@/lib/utils";
import type { ActiveAdminOrder } from "@/services/order-admin.service";
import { orderStatusUpdateSchema } from "@/validations/order-admin";

const muteKey = "restaurant-os:order-alerts-muted";
const muteChangeEvent = "order-alert-mute-change";
let inMemoryMute = false;

function readMutePreference() {
  try {
    return window.localStorage.getItem(muteKey) === "true";
  } catch {
    return inMemoryMute;
  }
}

function subscribeToMutePreference(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(muteChangeEvent, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(muteChangeEvent, update);
  };
}

const columns = {
  PLACED: { border: "border-t-accent", tone: "info" },
  PREPARING: { border: "border-t-warning", tone: "warning" },
  SERVED: { border: "border-t-success", tone: "success" },
} as const;

function elapsedTime(placedAt: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(placedAt)) / 60000));
  if (!minutes) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m ago`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h ago`;
}

function OrderCard({ order, now, refresh }: { order: ActiveAdminOrder; now: number | null; refresh: () => void }) {
  const { pending, submit } = useAdminMutation(
    `/api/admin/orders/${encodeURIComponent(order.id)}/status`,
    orderStatusUpdateSchema,
    { method: "PATCH", onSuccess: refresh },
  );
  const nextStatus = order.status === "PLACED" ? "PREPARING" : order.status === "PREPARING" ? "SERVED" : null;

  return (
    <Card className={cn("space-y-3 p-3 sm:p-4", order.status === "PLACED" && "border-accent/45")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold tracking-tight text-primary lg:text-2xl">Table {order.tableNumber}</h3>
          <p className="break-words text-sm text-muted-foreground">{order.customerName}</p>
          {order.maskedPhone && <p className="text-sm text-muted-foreground">{order.maskedPhone}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {order.status === "PLACED" && <StatusBadge label="New order" tone="info" />}
          <time className="text-sm font-semibold tabular-nums text-muted-foreground" dateTime={order.createdAt}
            title={formatAdminOrderDate(order.createdAt)}>{now === null ? formatAdminOrderDate(order.createdAt) : elapsedTime(order.createdAt, now)}</time>
        </div>
      </div>
      <ul className="space-y-2 border-y border-border py-3 text-sm">
        {order.items.map((item) => (
          <li key={item.id} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-1">
            <span className="font-semibold tabular-nums">{item.quantity}×</span>
            <div className="break-words">
              <p>{item.name}</p>
              {item.choices && <p className="font-semibold text-primary">{item.choices}</p>}
              {item.note && <p className="whitespace-pre-wrap text-muted-foreground">{item.note}</p>}
            </div>
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between gap-2 text-sm font-semibold">
        <span>Total</span><Price amount={Number(order.total)} />
      </p>
      <div className="flex flex-wrap gap-2 [&_button]:grow">
        {nextStatus && (
          <Button type="button" disabled={pending} onClick={() => void submit({ status: nextStatus })}>
            {nextStatus === "PREPARING" ? "Start preparing" : "Mark served"}
          </Button>
        )}
        <ConfirmAdminAction label="Cancel" title={`Cancel the order for table ${order.tableNumber}?`}
          description="This removes the order from the live board."
          confirmLabel="Cancel order" pending={pending} destructive onConfirm={() => submit({ status: "CANCELLED" })} />
      </div>
    </Card>
  );
}

export function LiveOrderBoard({ initialOrders }: { initialOrders: ActiveAdminOrder[] }) {
  const router = useRouter();
  const activeIds = useRef(new Set(initialOrders.map(({ id }) => id)));
  const [now, setNow] = useState<number | null>(null);
  const [seenOrders] = useState(() => new Set(initialOrders.map(({ id }) => id)));
  const muted = useSyncExternalStore(subscribeToMutePreference, readMutePreference, () => false);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    const firstFrame = window.requestAnimationFrame(updateTime);
    const timer = window.setInterval(updateTime, 5000);
    function unlockAudio() {
      try {
        const context = audio.current ?? new AudioContext();
        audio.current = context;
        if (context.state !== "running") void context.resume().catch(() => {});
      } catch {
        // Visual notifications still work when audio is unavailable.
      }
    }
    window.addEventListener("click", unlockAudio, { capture: true });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.clearInterval(timer);
      window.removeEventListener("click", unlockAudio, { capture: true });
      if (audio.current) void audio.current.close().catch(() => {});
      audio.current = null;
    };
  }, []);

  const notify = useCallback((orders: ActiveAdminOrder[]) => {
    const nextIds = new Set(orders.map(({ id }) => id));
    const orderLeftBoard = [...activeIds.current].some((id) => !nextIds.has(id));
    activeIds.current = nextIds;
    if (orderLeftBoard) router.refresh();

    const newOrders = orders.filter(({ id }) => !seenOrders.has(id));
    if (!newOrders.length) return;
    for (const order of newOrders) seenOrders.add(order.id);

    toast.info(newOrders.length === 1 ? `New order for table ${newOrders[0].tableNumber}` : `${newOrders.length} new orders`);
    const context = audio.current;
    if (context?.state !== "running" || readMutePreference()) return;

    try {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const start = context.currentTime;
      tone.frequency.setValueAtTime(660, start);
      tone.frequency.setValueAtTime(880, start + 0.09);
      volume.gain.setValueAtTime(0.001, start);
      volume.gain.exponentialRampToValueAtTime(0.1, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      tone.connect(volume).connect(context.destination);
      tone.onended = () => { tone.disconnect(); volume.disconnect(); };
      tone.start(start);
      tone.stop(start + 0.23);
    } catch {
      // The browser can suspend audio between the poll and playback.
    }
  }, [router, seenOrders]);

  const { data: orders, failed, refresh } = useAdminPolling("/api/admin/orders/active", initialOrders, { onUpdate: notify });

  function toggleMute() {
    const nextMuted = !muted;
    try {
      window.localStorage.setItem(muteKey, String(nextMuted));
    } catch {
      inMemoryMute = nextMuted;
    }
    window.dispatchEvent(new Event(muteChangeEvent));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-surface border border-border bg-card px-3 py-2">
        <p role="status" className={cn("text-sm", failed ? "text-destructive" : "text-muted-foreground")}>
          {failed ? "Live updates paused. Retrying automatically." : "Orders update every 5 seconds."}
        </p>
        <Button type="button" variant="secondary" aria-pressed={muted} onClick={toggleMute}>
          {muted ? <VolumeX aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-4" />}
          Mute order alerts
          <span aria-hidden="true" className="border-l border-border pl-2 text-meta text-muted-foreground">{muted ? "Muted" : "Sound on"}</span>
        </Button>
      </div>
      <div className="grid items-start gap-3 md:grid-cols-3">
        {activeOrderStatuses.map((status) => {
          const columnOrders = orders.filter((order) => order.status === status);
          return (
            <section key={status} aria-labelledby={`orders-${status}`}
              className={cn("min-w-0 space-y-3 rounded-surface border border-border border-t-4 bg-muted p-2.5 lg:p-3", columns[status].border)}>
              <h2 id={`orders-${status}`} className="flex items-center justify-between gap-2 px-1 font-semibold">
                <StatusBadge label={orderStatusLabels[status]} tone={columns[status].tone} />
                <span className="rounded-full bg-card px-2.5 py-0.5 text-sm tabular-nums text-muted-foreground">{columnOrders.length}</span>
              </h2>
              {columnOrders.map((order) => <OrderCard key={order.id} order={order} now={now} refresh={refresh} />)}
              {!columnOrders.length && <EmptyState title="No orders" description={status === "PLACED"
                ? "New table orders appear here." : "Orders appear here when staff update their status."} />}
            </section>
          );
        })}
      </div>
    </div>
  );
}
