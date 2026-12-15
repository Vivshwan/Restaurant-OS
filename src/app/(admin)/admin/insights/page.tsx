import type { Metadata } from "next";
import Link from "next/link";
import { InsightsPanel } from "@/components/admin/insights-panel";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { formatReportRange } from "@/lib/report-period";
import { getInsightPeriod } from "@/lib/insight-period";
import { getCachedInsights } from "@/services/insight.service";
import { insightPeriodSchema } from "@/validations/insight";

export const metadata: Metadata = { title: "AI insights" };

export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ periodType?: string | string[] }> }) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="AI insights" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const parsed = insightPeriodSchema.safeParse((await searchParams).periodType);
  const periodType = parsed.success ? parsed.data : "WEEKLY";
  const period = getInsightPeriod(periodType);
  const cached = await getCachedInsights(restaurant.id, periodType, period);
  const periodControl = (
    <nav aria-label="Insight period" className="inline-flex gap-1 rounded-control bg-muted p-1">
      {insightPeriodSchema.options.map((type) => (
        <Button key={type} asChild variant={type === periodType ? "default" : "outline"} className="h-11 border-0">
          <Link href={`/admin/insights?periodType=${type}`} aria-current={type === periodType ? "true" : undefined}>
            {type === "WEEKLY" ? "Weekly" : "Monthly"}
          </Link>
        </Button>
      ))}
    </nav>
  );
  return <InsightsPanel key={`${periodType}:${period.from}:${cached?.createdAt ?? "empty"}`}
    periodType={periodType} cached={cached} restaurantName={restaurant.name} rangeLabel={formatReportRange(period)}
    periodControl={periodControl} />;
}
