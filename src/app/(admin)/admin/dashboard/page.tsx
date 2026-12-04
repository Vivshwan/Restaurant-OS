import { ArrowRight, ClipboardList, Package, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader, DashboardStockLabel } from "@/components/admin/admin-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getAdminDashboardSummary } from "@/services/order-admin.service";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Dashboard" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const summary = await getAdminDashboardSummary(restaurant.id);
  return (
    <>
      <AdminPageHeader title="Dashboard" restaurantName={restaurant.name} />
      <section aria-labelledby="service-heading" className="space-y-3">
        <h2 id="service-heading" className="text-panel">Current service</h2>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <Card className="flex flex-col items-start gap-3 border-primary/25 bg-success-subtle p-5">
            <h3 className="flex items-center gap-2 font-semibold text-primary"><ClipboardList aria-hidden="true" className="size-4" /> Active orders</h3>
            <p className="text-4xl font-semibold tracking-tight text-primary tabular-nums">{summary.activeOrders}</p>
            <p className="text-sm text-muted-foreground">{summary.occupiedTables} {summary.occupiedTables === 1 ? "table in use" : "tables in use"}</p>
            <Button asChild variant="primary" className="mt-auto min-h-10"><Link href="/admin/orders">Open live orders</Link></Button>
          </Card>
          <Card aria-labelledby="attention-heading" className="p-4 sm:p-5">
            <h3 id="attention-heading" className="mb-2 text-panel">Needs attention</h3>
            <ul className="divide-y divide-border">
              <li>
                <Link href="/admin/tables" className="flex items-center gap-3 rounded-detail py-3 text-sm hover:text-primary">
                  <ReceiptText className="size-5 shrink-0 text-accent" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Tables awaiting payment</span><span className="text-muted-foreground">Review open bills and record counter payments.</span></span>
                  <ArrowRight className="size-4 shrink-0 text-accent" aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link href="/admin/inventory" className="flex items-center gap-3 rounded-detail py-3 text-sm hover:text-primary">
                  <Package className="size-5 shrink-0 text-warning" aria-hidden="true" />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">Low-stock items</span><span className="text-muted-foreground"><DashboardStockLabel /></span></span>
                  <ArrowRight className="size-4 shrink-0 text-accent" aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </Card>
        </div>
      </section>
      <Card aria-labelledby="daily-heading" className="p-4 sm:p-5">
        <h2 id="daily-heading" className="text-panel">Today’s totals</h2>
        <dl className="mt-3 grid grid-cols-2 gap-4 border-t border-border pt-3">
          <div><dt className="text-sm text-muted-foreground">Orders placed</dt><dd className="text-xl font-semibold tabular-nums">{summary.orders}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Paid revenue</dt><dd className="wrap-break-word text-xl font-semibold"><Price amount={summary.revenue} /></dd></div>
        </dl>
      </Card>
    </>
  );
}
