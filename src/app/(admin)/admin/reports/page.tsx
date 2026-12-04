import { Download } from "lucide-react";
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
import { getReportPeriod, reportQuerySchema } from "@/lib/report-period";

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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminPageHeader title="Sales reports" restaurantName={restaurant.name} />
        {parsed.success && (
          <Button asChild variant="outline">
            <a href={`/api/admin/reports/export?${exportQuery}`} download>
              <Download className="size-4" aria-hidden="true" /> Export CSV
            </a>
          </Button>
        )}
      </div>
      <Card aria-label="Report date range" className="space-y-3 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <nav aria-label="Report period" className="inline-flex gap-1 rounded-control bg-muted p-1">
            {(["weekly", "monthly"] as const).map((mode) => (
              <Button key={mode} asChild variant={period.period === mode ? "default" : "outline"} className="h-9 border-0">
                <Link href={`${reportsPath}?period=${mode}`} aria-current={period.period === mode ? "true" : undefined}>
                  {mode === "weekly" ? "Weekly" : "Monthly"}
                </Link>
              </Button>
            ))}
          </nav>
          <Form key={key} action={reportsPath} className="flex flex-wrap items-end gap-3 [&_input]:h-10 [&_input]:text-sm">
            <input type="hidden" name="period" value={period.period} />
            <div className="grid gap-2">
              <Label htmlFor="sales-from">From</Label>
              <Input type="date" id="sales-from" name="from" required defaultValue={period.from} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sales-to">To</Label>
              <Input type="date" id="sales-to" name="to" required defaultValue={period.to} />
            </div>
            <Button type="submit" variant="secondary" className="h-10">Apply dates</Button>
          </Form>
        </div>
        {!parsed.success && <p role="alert" className="text-sm text-destructive">{parsed.error.issues[0].message}</p>}
      </Card>
      {parsed.success && (
        <Suspense key={key} fallback={<SalesReportLoading />}>
          <SalesReportContent restaurantId={restaurant.id} period={period} />
        </Suspense>
      )}
    </>
  );
}
