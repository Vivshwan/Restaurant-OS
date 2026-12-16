import { ChartNoAxesCombined, IndianRupee, ReceiptText, Star } from "lucide-react";
import { KpiTile } from "@/components/admin/kpi-tile";
import { SalesCharts } from "@/components/admin/sales-charts";
import { AdminTable } from "@/components/admin/admin-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/shared/skeleton";
import { Card } from "@/components/ui/card";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/utils";
import { type ReportPeriod } from "@/lib/report-period";
import { getSalesReport, type ItemSales } from "@/services/report.service";

const count = new Intl.NumberFormat("en-IN");
const rating = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function RankedItems({ items, title }: { items: ItemSales[]; title: string }) {
  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <h2 className="text-panel">{title}</h2>
      {items.length ? (
        <ol className="mt-2 list-decimal divide-y divide-border pl-6 text-sm marker:font-semibold marker:text-accent-text">
          {items.map((item) => (
            <li key={item.id} className="py-2 pl-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 wrap-break-word font-medium">{item.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {count.format(item.units)} {item.units === 1 ? "unit" : "units"}
                </span>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="mt-2 text-sm text-muted-foreground">No item sales recorded.</p>}
    </Card>
  );
}

function ItemSalesTable({ items, title }: { items: ItemSales[]; title: string }) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <header className="space-y-1 border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-panel">{title}</h2>
        <p className="text-sm text-muted-foreground">Item revenue excludes tax. Estimated profit uses the current menu cost.</p>
      </header>
      {items.length ? (
        <AdminTable aria-label={title}>
          <TableHeader><TableRow>
            <TableHead>Menu item</TableHead>
            <TableHead>Category</TableHead>
            <TableHead className="text-right">Units sold</TableHead>
            <TableHead className="text-right">Revenue</TableHead>
            <TableHead className="text-right">Est. profit</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="min-w-28 font-medium">{item.name}</TableCell>
                <TableCell className="text-muted-foreground">{item.category}</TableCell>
                <TableCell className="text-right tabular-nums">{count.format(item.units)}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">{formatINR(Number(item.revenue))}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">
                  {item.estimatedProfit === null ? <><span aria-hidden="true">—</span><span className="sr-only">Cost price unavailable</span></> : formatINR(Number(item.estimatedProfit))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </AdminTable>
      ) : <p className="p-4 text-sm text-muted-foreground">No item sales recorded.</p>}
    </Card>
  );
}

export async function SalesReportContent({ restaurantId, period }: { restaurantId: string; period: ReportPeriod }) {
  const report = await getSalesReport(restaurantId, period);
  const ratingChange = report.averageRating !== null && report.previousRating
    ? (report.averageRating - report.previousRating) / report.previousRating : undefined;

  return (
    <div className="min-w-0 space-y-4" data-sales-report>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label="Total revenue" value={report.revenue} format="currency" icon={IndianRupee} featured
          change={report.change.revenue === null ? undefined : report.change.revenue / 100}
          comparison="vs previous period" detail={report.change.revenue === null ? "No previous data" : undefined} />
        <KpiTile label="Paid orders" value={report.orders} format="count" icon={ReceiptText}
          change={report.change.orders === null ? undefined : report.change.orders / 100}
          comparison="vs previous period" detail={report.change.orders === null ? "No previous data" : undefined} />
        <KpiTile label="Average order value" value={report.orders ? report.averageOrderValue : "—"} format="currency" icon={ChartNoAxesCombined}
          change={!report.orders || report.change.averageOrderValue === null ? undefined : report.change.averageOrderValue / 100}
          comparison="vs previous period"
          detail={report.change.averageOrderValue === null ? "No previous data" : !report.orders ? "No paid orders" : undefined} />
        <KpiTile label="Average rating" value={report.averageRating ?? "—"} format="rating" icon={Star}
          change={ratingChange} comparison="vs previous period"
          detail={<>{count.format(report.feedbackCount)} {report.feedbackCount === 1 ? "review" : "reviews"}
            {!report.previousRating && <span className="block">No previous data</span>}
          </>} />
      </div>
      {report.orders ? (
        <>
          <SalesCharts revision={`${period.period}:${period.from}:${period.to}`} dailyRevenue={report.dailyRevenue} hourlyOrders={report.hourlyOrders} />
          <div className="grid gap-4 xl:grid-cols-2">
            <RankedItems title="Top selling items" items={report.topItems} />
            {!!report.bottomItems.length && <RankedItems title="Bottom selling items" items={report.bottomItems} />}
          </div>
          <Card aria-label="Category revenue share" className="min-w-0 space-y-4 p-4 sm:p-5">
            <div>
              <h2 className="text-panel">Category revenue share</h2>
              <p className="text-sm text-muted-foreground">Share of item revenue before tax</p>
            </div>
            {report.categories.length ? (
              <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {report.categories.map((category) => (
                  <li key={category.id} className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                      <span className="break-words font-medium">{category.name}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatINR(Number(category.revenue))} · {rating.format(category.share)}%
                      </span>
                    </div>
                    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-chart-1" style={{ width: `${category.share}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No item revenue recorded.</p>}
          </Card>
          <ItemSalesTable title="Item sales and estimated profit" items={report.items} />
        </>
      ) : <EmptyState title="No paid orders in this period" description="Choose another date range to view sales." />}
    </div>
  );
}

export function SalesReportLoading() {
  return (
    <div role="status" aria-label="Loading sales report" className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((position) => <Skeleton key={position} className="h-24 rounded-surface border border-border" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-64 rounded-surface border border-border" />
        <Skeleton className="h-64 rounded-surface border border-border" />
      </div>
    </div>
  );
}
