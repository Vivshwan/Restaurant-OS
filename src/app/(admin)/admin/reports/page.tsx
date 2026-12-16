import { Download } from "lucide-react";
import { AdminFeatureSlots } from "@/components/admin/admin-feature-slots";
import { PrintButton } from "@/components/admin/print-button";
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { SalesReportContent, SalesReportLoading } from "@/components/admin/sales-report";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { formatReportRange, getReportPeriod, reportQuerySchema } from "@/lib/report-period";

export const metadata: Metadata = { title: "Sales reports" };

const reportsPath = "/admin/reports";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Sales reports" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;

  const parsed = reportQuerySchema.safeParse(await searchParams);
  const period = getReportPeriod(parsed.success ? parsed.data : { period: "weekly" });
  const key = `${period.period}:${period.from}:${period.to}`;
  const exportQuery = new URLSearchParams({ period: period.period, from: period.from, to: period.to });

  return (
    <>
      <Card aria-label="Report date range" className="space-y-3 p-4 print:hidden">
        <div className="flex flex-wrap items-end gap-4">
          <nav aria-label="Report period" className="inline-flex gap-1 rounded-control bg-muted p-1">
            {(["weekly", "monthly"] as const).map((mode) => (
              <Button key={mode} asChild variant={period.period === mode ? "default" : "outline"} className="h-11 border-0">
                <Link data-admin-chart-filter href={`${reportsPath}?period=${mode}`} aria-current={period.period === mode ? "true" : undefined}>
                  {mode === "weekly" ? "Weekly" : "Monthly"}
                </Link>
              </Button>
            ))}
          </nav>
          <Form data-admin-chart-filter key={key} action={reportsPath} className="flex w-full min-w-0 flex-wrap items-end gap-3 lg:w-auto lg:flex-1 [&_input]:h-11 [&_input]:text-sm">
            <input type="hidden" name="period" value={period.period} />
            <div className="grid gap-2">
              <Label htmlFor="sales-from">From</Label>
              <Input type="date" id="sales-from" name="from" required defaultValue={period.from} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sales-to">To</Label>
              <Input type="date" id="sales-to" name="to" required defaultValue={period.to} />
            </div>
            <Button type="submit" variant="outline" className="h-11">Apply dates</Button>
            {parsed.success && (
              <div className="ml-auto flex flex-wrap gap-2">
                <Button asChild className="h-11">
                  <a href={`/api/admin/reports/export?${exportQuery}`} download>
                    <Download className="size-4" aria-hidden="true" /> Export CSV
                  </a>
                </Button>
                <AdminFeatureSlots slots={{ exportPdf: <PrintButton label="Export PDF" /> }} />
              </div>
            )}
          </Form>
        </div>
        {!parsed.success && <p role="alert" className="text-sm text-destructive">{parsed.error.issues[0].message}</p>}
      </Card>
      <AdminPageHeader title="Sales reports" restaurantName={restaurant.name} description={formatReportRange(period)} />
      {parsed.success && (
        <Suspense key={key} fallback={<SalesReportLoading />}>
          <SalesReportContent restaurantId={restaurant.id} period={period} />
        </Suspense>
      )}
    </>
  );
}
