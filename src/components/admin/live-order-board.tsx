"use client";

import { ArrowRight, Check, ChefHat, ClipboardList, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { AdminFeatureSlots, type AdminFeatureContent } from "@/components/admin/admin-feature-slots";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { ConfirmAdminAction } from "@/components/admin/confirm-admin-action";
import { LiveIndicator } from "@/components/admin/live-indicator";
import { OrderReceiptActions } from "@/components/admin/order-receipt-actions";
import { StatusBadge } from "@/components/shared/status-badge";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import { adminPollIntervalMs, useAdminPolling } from "@/hooks/useAdminPolling";
import { formatAdminOrderDate, orderStatusLabels } from "@/lib/admin-orders";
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

function elapsedTime(placedAt: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(placedAt)) / 60000));
  if (!minutes) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m ago`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h ago`;
}

const columns = [
  { statuses: ["PLACED"], title: "Placed", tone: "info", icon: ClipboardList, border: "border-accent/30" },
  { statuses: ["PREPARING"], title: "Preparing", tone: "warning", icon: ChefHat, border: "border-warning/30" },
  { statuses: ["SERVED", "COMPLETED"], title: "Served and completed", tone: "success", icon: Check, border: "border-success/30" },
] as const;

const placedTime = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

function OrderCard({ order, now, refresh, isNew, printKot }: {
  order: ActiveAdminOrder; now: number | null; refresh: () => void; isNew: boolean; printKot?: ReactNode;
}) {
  const [stockAction, setStockAction] = useState<"RESTORE" | "WASTE">();
  const { pending, submit } = useAdminMutation(
    `/api/admin/orders/${encodeURIComponent(order.id)}/status`,
    orderStatusUpdateSchema,
    { method: "PATCH", onSuccess: refresh },
  );
  const nextStatus = order.status === "PLACED" ? "PREPARING" : order.status === "PREPARING" ? "SERVED" : null;
  const served = order.status === "SERVED" || order.status === "COMPLETED";
  const tone = order.status === "PLACED" ? "info" : order.status === "PREPARING" ? "warning" : "success";
  const orderRef = order.id.slice(-6).toUpperCase();

  return (
    <Card aria-label={`Table ${order.tableNumber}, order ${orderRef}`}
      className={cn("space-y-3 p-3 xl:p-4", isNew && "border-accent/75")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <h3 className="wrap-break-word text-lg leading-tight font-semibold lg:text-xl">Table {String(order.tableNumber).padStart(2, "0")}</h3>
        <Price amount={Number(order.total)} className="text-base font-semibold text-primary" />
      </div>
      <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs tabular-nums text-muted-foreground">
        <span className="font-semibold">#{orderRef}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={order.createdAt} title={formatAdminOrderDate(order.createdAt)}>{placedTime.format(new Date(order.createdAt))} IST</time>
        {order.status === "PREPARING" && now !== null && <span>· placed {elapsedTime(order.createdAt, now)}</span>}
      </p>
      <p className="wrap-break-word text-xs text-muted-foreground">
        {order.customerName}{order.maskedPhone && <span> · {order.maskedPhone}</span>}
      </p>
      {order.items.length > 0 && <ul className="space-y-2 border-y border-border py-3 text-sm md:text-base">
        {order.items.map((item) => (
          <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
            <span className="font-semibold tabular-nums">{item.quantity}×</span>
            <div className="min-w-0 wrap-break-word">
              <p className="font-medium">{item.name}</p>
              {item.size && <p className="mt-0.5 pl-2 text-xs text-muted-foreground">Size: {item.size}</p>}
              {item.options.map((option, index) => (
                <p key={index} className="mt-0.5 pl-2 text-xs text-muted-foreground">{option}</p>
              ))}
              {item.note && <p className="mt-1 pl-2 text-xs whitespace-pre-wrap text-warning">Instructions: {item.note}</p>}
            </div>
          </li>
        ))}
      </ul>}
      <div className="flex flex-wrap gap-1.5">
        <StatusBadge label={orderStatusLabels[order.status]} tone={tone} />
        {served && <StatusBadge label={order.payment ? "Paid" : "Unpaid"} tone={order.payment ? "success" : "warning"} />}
        {isNew && <StatusBadge label="New" tone="info" />}
      </div>
      <div className="flex flex-wrap gap-1.5 [&_a]:h-9 [&_a]:min-w-0 [&_a]:px-2 [&_a]:text-xs [&_button]:h-9 [&_button]:min-w-0 [&_button]:px-2 [&_button]:text-xs">
        {nextStatus && (
          <Button type="button" disabled={pending} onClick={() => void submit({ status: nextStatus })}>
            {nextStatus === "PREPARING" ? <ChefHat aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
            {nextStatus === "PREPARING" ? "Start prep" : "Mark served"}
          </Button>
        )}
        <Button asChild variant="outline"><Link id={`live-order-${order.id}`} scroll={false} prefetch={false}
          href={`/admin/orders?order=${encodeURIComponent(order.id)}`}>View details</Link></Button>
        {served && <OrderReceiptActions orderId={order.id} compact />}
        {order.status !== "COMPLETED" && <ConfirmAdminAction label="Cancel" title={`Cancel the order for table ${order.tableNumber}?`}
          description="This removes the order from the live board."
          confirmLabel="Cancel order" pending={pending} destructive confirmDisabled={order.stockWasDeducted && served && !stockAction}
          onConfirm={() => submit({ status: "CANCELLED", stockAction: order.stockWasDeducted ? stockAction : undefined })}>
          {order.stockWasDeducted && <label className="grid gap-1 text-sm">
            Stock action
            <select className="min-h-11 rounded-control border border-control-border bg-muted px-3 py-2 text-sm focus-visible:outline-primary" disabled={pending}
              value={stockAction ?? (served ? "" : "RESTORE")}
              onChange={(event) => setStockAction(event.target.value === "RESTORE" || event.target.value === "WASTE" ? event.target.value : undefined)}>
              <option value="" disabled>Choose an action</option>
              <option value="RESTORE">Return ingredients to stock</option>
              <option value="WASTE">Record as wastage</option>
            </select>
          </label>}
        </ConfirmAdminAction>}
        <AdminFeatureSlots slots={{ printKot }} />
      </div>
    </Card>
  );
}

export function LiveOrderBoard({ initialOrders, completed, restaurantName, counterOrder, kotActions }: {
  initialOrders: ActiveAdminOrder[];
  completed: ActiveAdminOrder[];
  restaurantName: string;
  counterOrder?: AdminFeatureContent["counterOrders"];
  kotActions?: Record<string, ReactNode>;
}) {

  const router = useRouter();
  const activeIds = useRef(new Set(initialOrders.map(({ id }) => id)));
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(() => new Set());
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
    setHighlighted(new Set(newOrders.map(({ id }) => id)));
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

  const { data: orders, failed, refresh, lastSyncedAt } = useAdminPolling("/api/admin/orders/active", initialOrders, { onUpdate: notify });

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
      <AdminPageHeader title="Live order queue" restaurantName={restaurantName}
        description="Manage active table orders, kitchen prep, and fulfillment."
        actions={<Button asChild variant="outline"><Link href="/admin/orders/history">Order history <ArrowRight aria-hidden="true" className="size-4" /></Link></Button>}
        featureSlots={{ counterOrders: counterOrder }} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-surface border border-border bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <LiveIndicator lastSyncedAt={lastSyncedAt} failed={failed} />
          <p role="status" className={cn("text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
            {failed ? "Retrying automatically." : "Refreshes every " + adminPollIntervalMs / 1000 + "s"}
          </p>
        </div>
        <Button type="button" variant="outline" className="h-9 px-2.5 text-xs" aria-pressed={muted} onClick={toggleMute}>
          {muted ? <VolumeX aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-4" />}
          Mute order alerts
          <span aria-hidden="true" className="border-l border-border pl-2 text-muted-foreground">{muted ? "Muted" : "Sound on"}</span>
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {columns.map(({ statuses, title, tone, icon: Icon, border }) => {
          const columnOrders = [...orders, ...completed].filter((order) => statuses.some((status) => status === order.status));
          return (
            <section key={title} aria-labelledby={`orders-${tone}`} className={cn("min-w-0 overflow-hidden rounded-surface border bg-card", border)}>
              <h2 id={`orders-${tone}`} className={cn("flex items-center gap-2 border-b border-border px-3 py-3 text-sm font-semibold xl:px-4 xl:text-base",
                tone === "info" ? "bg-info-subtle text-accent" : tone === "warning" ? "bg-warning-subtle text-warning" : "bg-success-subtle text-success")}>
                <Icon aria-hidden="true" className="size-4 shrink-0" />{title} ({columnOrders.length})
              </h2>
              <div className="space-y-2.5 bg-background/50 p-2.5 md:max-h-[35rem] md:overflow-y-auto md:overscroll-contain">
                {columnOrders.map((order) => <OrderCard key={order.id} order={order} now={now} refresh={refresh}
                  isNew={highlighted.has(order.id)} printKot={kotActions?.[order.id]} />)}
                {!columnOrders.length && <p className="rounded-control border border-dashed border-border p-4 text-sm text-muted-foreground">No orders in this column.</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
