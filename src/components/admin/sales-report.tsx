import { SalesCharts } from "@/components/admin/sales-charts";
import { AdminTable } from "@/components/admin/admin-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/shared/skeleton";
import { Card } from "@/components/ui/card";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn, formatINR } from "@/lib/utils";
import { dayMilliseconds, type ReportPeriod } from "@/lib/report-period";
import { getSalesReport, type ItemSales } from "@/services/report.service";

const count = new Intl.NumberFormat("en-IN");
const percentage = new Intl.NumberFormat("en-IN", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 });
const rating = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

function ItemSalesTable({ items, title, full = false }: { items: ItemSales[]; title: string; full?: boolean }) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <header className="space-y-1 border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-panel">{title}</h2>
        {full && <p className="text-sm text-muted-foreground">Item revenue excludes tax. Estimated profit uses the current menu cost.</p>}
      </header>
      {items.length ? (
        <AdminTable aria-label={title}>
          <TableHeader><TableRow>
            <TableHead>Menu item</TableHead>
            {full && <TableHead>Category</TableHead>}
            <TableHead className="text-right">Units sold</TableHead>
            <TableHead className="text-right">Revenue</TableHead>
            {full && <TableHead className="text-right">Est. profit</TableHead>}
          </TableRow></TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="min-w-28 font-medium">{item.name}</TableCell>
                {full && <TableCell className="text-muted-foreground">{item.category}</TableCell>}
                <TableCell className="text-right tabular-nums">{count.format(item.units)}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">{formatINR(Number(item.revenue))}</TableCell>
                {full && <TableCell className="whitespace-nowrap text-right tabular-nums">
                  {item.estimatedProfit === null ? <><span aria-hidden="true">—</span><span className="sr-only">Cost price unavailable</span></> : formatINR(Number(item.estimatedProfit))}
                </TableCell>}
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
  const days = (period.end.getTime() - period.start.getTime()) / dayMilliseconds;
  const metrics = [
    { title: "Total revenue", value: formatINR(report.revenue), change: report.change.revenue },
    { title: "Paid orders", value: count.format(report.orders), change: report.change.orders },
    { title: "Average order value", value: report.orders ? formatINR(report.averageOrderValue) : "—", change: report.change.averageOrderValue },
  ];

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ title, value, change }) => (
          <div key={title} className={cn("min-w-0 space-y-1 rounded-surface border border-border bg-card p-4", title === "Total revenue" && "border-primary/25 bg-success-subtle")}>
            <dt className="text-sm font-medium text-muted-foreground">{title}</dt>
            <dd className="break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</dd>
            <dd className="text-xs text-muted-foreground">
              {change === null ? "No data for the previous period" : (
                <><span className={cn("font-semibold tabular-nums", change > 0 && "text-primary", change < 0 && "text-destructive")}>
                  {percentage.format(change / 100)}
                </span> vs previous {days} {days === 1 ? "day" : "days"}</>
              )}
            </dd>
          </div>
        ))}
        <div className="min-w-0 space-y-1 rounded-surface border border-border bg-card p-4">
          <dt className="text-sm font-medium text-muted-foreground">Average rating</dt>
          <dd className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
            {report.averageRating === null ? "—" : <>{rating.format(report.averageRating)} <span className="text-sm text-muted-foreground">/ 5</span></>}
          </dd>
          <dd className="text-xs text-muted-foreground">{count.format(report.feedbackCount)} {report.feedbackCount === 1 ? "review" : "reviews"}</dd>
        </div>
      </dl>
      {report.orders ? (
        <>
          <SalesCharts dailyRevenue={report.dailyRevenue} hourlyOrders={report.hourlyOrders} />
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
                      <div className="h-full rounded-full bg-primary" style={{ width: `${category.share}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No item revenue recorded.</p>}
          </Card>
          <div className="grid gap-4 xl:grid-cols-2">
            <ItemSalesTable title="Top 5 by units sold" items={report.topItems} />
            <ItemSalesTable title="Bottom 5 by units sold" items={report.bottomItems} />
          </div>
          <ItemSalesTable title="Item sales and estimated profit" items={report.items} full />
        </>
      ) : <EmptyState title="No paid orders in this period" description="Choose another date range to view sales." />}
    </div>
  );
}

export function SalesReportLoading() {
  return (
    <div role="status" aria-label="Loading sales report" className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[1, 2, 3, 4].map((position) => <Skeleton key={position} className="h-24 rounded-surface border border-border" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-64 rounded-surface border border-border" />
        <Skeleton className="h-64 rounded-surface border border-border" />
      </div>
    </div>
  );
}
