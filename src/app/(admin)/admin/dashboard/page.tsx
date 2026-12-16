import { Activity, Armchair, ArrowRight, ChartNoAxesCombined, CircleCheck, CircleDot, ClipboardList, Package, ReceiptText, Star, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, DashboardRefresh } from "@/components/admin/admin-shell";
import { DashboardSalesChart } from "@/components/admin/dashboard-sales-chart";
import { DashboardAttention, DashboardTableChip } from "@/components/admin/dashboard-motion";
import { AnimatedValue } from "@/components/shared/animated-number";
import { adminMotion } from "@/lib/motion";
import { KpiTile } from "@/components/admin/kpi-tile";
import { SectionCard } from "@/components/admin/section-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { orderStatusLabels } from "@/lib/admin-orders";
import { reportTimeZone } from "@/lib/report-period";
import { getAdminDashboardSummary } from "@/services/order-admin.service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const businessDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: reportTimeZone });
const time = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: reportTimeZone });
const tones = { PLACED: "info", PREPARING: "warning", SERVED: "success", COMPLETED: "success", CANCELLED: "danger" } as const;

export default async function DashboardPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Dashboard" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const summary = await getAdminDashboardSummary(restaurant.id);
  const heldTables = summary.tables.filter(({ status }) => status !== "FREE");
  const awaitingPayment = summary.tables.filter((table) => table.awaitingPayment);
  const nameList = awaitingPayment.map(({ number }) => "Table " + number).join(", ");

  return (
    <>
      <DashboardRefresh />
      <AdminPageHeader title="Dashboard" restaurantName={restaurant.name}
        description={"Current service and performance overview · " + businessDate.format(new Date(summary.date)) + " (IST)"} />
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Active orders" icon={ClipboardList} className="border-success/30 bg-success-subtle">
          <div className="my-auto">
            <p className="text-5xl leading-tight font-semibold text-foreground tabular-nums">
              <AnimatedValue amount={summary.activeOrders} format="plain" fromZero milliseconds={adminMotion.chart} />
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{heldTables.length} {heldTables.length === 1 ? "table occupied" : "tables occupied"}</p>
          </div>
          <Button asChild variant="outline" className="mt-auto w-full border-control-border bg-background/30 text-accent-text hover:bg-muted">
            <Link href="/admin/orders">Open live orders <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </Button>
        </SectionCard>

        <DashboardAttention items={[
          ...awaitingPayment.map(({ id }) => `payment:${id}`),
          ...summary.lowStock.map((name) => `low:${name}`),
          ...summary.needsStockCount.map((name) => `count:${name}`),
        ]}>
          {awaitingPayment.length || summary.lowStock.length || summary.needsStockCount.length ? (
            <SectionCard title="Needs attention" icon={TriangleAlert} className="border-warning/35 bg-warning-subtle">
              <ul className="divide-y divide-border">
                {awaitingPayment.length > 0 && <li><Link href="/admin/tables" className="flex min-h-12 items-center gap-3 rounded-detail py-2 text-sm hover:text-accent-text">
                  <ReceiptText aria-hidden="true" className="size-4 shrink-0 text-warning" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Tables awaiting payment</span><span className="wrap-break-word text-xs text-muted-foreground">{nameList}</span></span>
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-warning" />
                </Link></li>}
                {summary.lowStock.length > 0 && <li><Link href="/admin/inventory#stock?status=attention" className="flex min-h-12 items-center gap-3 rounded-detail py-2 text-sm hover:text-accent-text">
                  <Package aria-hidden="true" className="size-4 shrink-0 text-warning" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Low-stock ingredients</span><span className="wrap-break-word text-xs text-muted-foreground">{summary.lowStock.join(", ")}</span></span>
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-warning" />
                </Link></li>}
                {summary.needsStockCount.length > 0 && <li><Link href="/admin/inventory#count-and-waste" className="flex min-h-12 items-center gap-3 rounded-detail py-2 text-sm hover:text-accent-text">
                  <TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Ingredients that need a count</span><span className="wrap-break-word text-xs text-muted-foreground">{summary.needsStockCount.join(", ")}</span></span>
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-warning" />
                </Link></li>}
              </ul>
            </SectionCard>
          ) : (
            <SectionCard title="All clear" icon={CircleCheck}>
              <p className="text-sm text-muted-foreground">No served tables are awaiting payment, and ingredients are above their stock thresholds.</p>
            </SectionCard>
          )}
        </DashboardAttention>

        <SectionCard title="Live table map" icon={Armchair}>
          {summary.tables.length ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(4.25rem,100%),1fr))] gap-2">
              {summary.tables.map((table) => {
                const active = table.status !== "FREE";
                const StatusIcon = table.awaitingPayment ? ReceiptText : active ? CircleDot : CircleCheck;
                return (
                  <DashboardTableChip key={table.id} tone={table.awaitingPayment ? "due" : active ? "active" : "free"}>
                    <p className="wrap-break-word text-xs font-semibold">Table {table.number}</p>
                    <p className={cn("mt-0.5 flex flex-wrap items-center justify-center gap-x-1 text-xs", table.awaitingPayment ? "text-warning" : active ? "text-success" : "text-muted-foreground")}>
                      <StatusIcon aria-hidden="true" className="size-3 shrink-0" />
                      {table.awaitingPayment ? <span title="Awaiting payment"><span className="sr-only">Payment </span>Due</span> : active ? "Active" : "Free"}
                    </p>
                  </DashboardTableChip>
                );
              })}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No tables registered.</p>}
          <Button asChild variant="secondary" className="mt-auto w-full">
            <Link href="/admin/tables">View tables <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </Button>
        </SectionCard>
      </div>

      <section aria-labelledby="daily-heading" className="space-y-3">
        <h2 id="daily-heading" className="text-base font-semibold">Today’s totals</h2>
        <div className="grid auto-rows-[minmax(8.5rem,auto)] grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiTile label="Orders placed" value={summary.orders} icon={ClipboardList}
            change={summary.previousOrders > 0 ? summary.orders / summary.previousOrders - 1 : undefined} />
          <KpiTile label="Paid revenue" value={summary.revenue} format="price" icon={ChartNoAxesCombined} featured
            change={summary.previousRevenue > 0 ? summary.revenue / summary.previousRevenue - 1 : undefined}
            sparkline={summary.previousRevenue > 0 && summary.hasSales ? summary.hourlyRevenue.map(({ revenue }) => revenue) : undefined} />
          <KpiTile label="Average ticket" value={summary.averageTicket ?? "—"} format="price"
            icon={ReceiptText} detail="Per paid order" />
          <KpiTile label="Customer satisfaction" value={summary.averageRating ?? "—"} format="rating"
            icon={Star} detail={summary.reviewCount + (summary.reviewCount === 1 ? " review today" : " reviews today")} />
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard title="Live sales and order timeline" icon={Activity}>
          <p className="text-xs text-muted-foreground">Paid revenue by hour (IST)</p>
          <DashboardSalesChart data={summary.hourlyRevenue} visible={summary.hasSales} />
          {!summary.hasSales && (
            <div className="grid min-h-64 items-center">
              <EmptyState title="No payments today" description="Paid revenue appears here as orders are settled." />
            </div>
          )}
        </SectionCard>
        <SectionCard title="Recent orders status feed" icon={ClipboardList}>
          {summary.recent.length ? (
            <ul className="divide-y divide-border">
              {summary.recent.map((order) => (
                <li key={order.id} className="grid gap-1.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-sm font-semibold">Table {order.tableNumber}</p>
                    <StatusBadge label={orderStatusLabels[order.status]} tone={tones[order.status]} />
                  </div>
                  <div className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
                    {order.items.length > 0 && <p className="min-w-0 wrap-break-word">
                      {order.items.map(({ quantity, name }) => quantity + " × " + name).join(", ")}
                      {order.otherItems > 0 && " · +" + order.otherItems + " more"}
                    </p>}
                    <time dateTime={order.createdAt} className="shrink-0 whitespace-nowrap">{time.format(new Date(order.createdAt))} IST</time>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No recent orders" />}
        </SectionCard>
      </div>
    </>
  );
}
