"use client";

import { ChevronDown, CircleDollarSign, Lightbulb, PackageX, Percent, ReceiptText, RefreshCw, Sparkles, TrendingDown, TrendingUp, TriangleAlert } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { CardSkeleton, Skeleton } from "@/components/shared/skeleton";
import { AdminFeatureSlots } from "@/components/admin/admin-feature-slots";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { KpiTile } from "@/components/admin/kpi-tile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatAdminOrderDate } from "@/lib/admin-orders";
import { adminMotion } from "@/lib/motion";
import type { CachedInsight } from "@/services/insight.service";
import type { InsightPeriodType, InsightReason } from "@/validations/insight";

const flags = {
  HIGH_PRICE_LOW_SALES: { label: "High price, low sales", icon: TriangleAlert },
  DECLINING: { label: "Declining sales", icon: TrendingDown },
  LOW_MARGIN: { label: "Low margin", icon: Percent },
  OUT_OF_STOCK_OFTEN: { label: "Currently unavailable", icon: PackageX },
} satisfies Record<InsightReason, { label: string; icon: typeof TriangleAlert }>;

const signedPercent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" });

function percent(value: number | null) {
  return value === null ? "—" : signedPercent.format(value / 100);
}

function FlaggedDetails({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return <>
    <Button type="button" variant="quiet" aria-expanded={open} aria-controls={id}
      onClick={() => setOpen(!open)} className="justify-start px-0 text-sm">
      <ChevronDown aria-hidden="true" className="admin-flag-chevron size-4" /> Details
    </Button>
    <div id={id} inert={!open} aria-hidden={!open || undefined} data-expanded={open}
      className="admin-insight-details grid grid-rows-[0fr] opacity-0 data-[expanded=true]:grid-rows-[1fr] data-[expanded=true]:opacity-100">
      <div className="min-h-0 space-y-3 overflow-hidden">{children}</div>
    </div>
  </>;
}

function insightDelay(index: number) {
  return { "--admin-row-delay": `${Math.min(index, 5) * adminMotion.rowDelay}ms` } as CSSProperties;
}

export function InsightsPanel({ periodType, cached, restaurantName, rangeLabel, periodControl }: {
  periodType: InsightPeriodType; cached: CachedInsight | null; restaurantName: string; rangeLabel: string; periodControl: ReactNode;
}) {
  const [insight, setInsight] = useState(cached);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [emptyHistory, setEmptyHistory] = useState(false);
  const [generation, setGeneration] = useState(0);

  async function generate() {
    setPending(true);
    setFailure(null);
    try {
      const response = await fetch("/api/admin/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodType, regenerate: Boolean(insight) }),
      });
      const result = await response.json() as { success: true; data: { insight: CachedInsight | null } } | { success: false; error: string };
      if (!result.success) {
        setFailure(result.error);
      } else if (response.ok) {
        setInsight(result.data.insight);
        if (result.data.insight) setGeneration((value) => value + 1);
        setEmptyHistory(!result.data.insight);
      }
    } catch {
      setFailure("Could not reach the insights service. Try again.");
    } finally {
      setPending(false);
    }
  }

  const button = (
    <Button type="button" disabled={pending} aria-busy={pending} onClick={() => void generate()} className="min-w-44">
      {pending || insight ? <RefreshCw className={pending ? "admin-regenerating size-4" : "size-4"} aria-hidden="true" />
        : <Sparkles className="size-4" aria-hidden="true" />}
      {pending ? "Generating insights…" : insight ? "Regenerate insights" : "Generate insights"}
    </Button>
  );

  return (
    <div className="space-y-4">
      <AdminPageHeader title="AI insights" description={rangeLabel} restaurantName={restaurantName}
        actions={<>
          {periodControl}
          <AdminFeatureSlots slots={{ askAiAssistant: <Button type="button" variant="outline" disabled>Ask AI assistant</Button> }} />
          {(!emptyHistory || insight) && button}
        </>} />
      {pending && <p role="status" className="sr-only">Generating insights</p>}
      <div className="space-y-4" aria-busy={pending}
        data-insight-generation={generation > 0 ? generation % 2 ? "odd" : "even" : undefined}>
        {failure && <ErrorState title="Couldn’t generate insights" description={failure} />}
        {insight ? (
          <>
            <Card className="admin-insight-in space-y-4 border-accent-text bg-[linear-gradient(135deg,var(--warning-subtle),var(--card)_75%)] p-4 sm:p-5" style={insightDelay(0)}>
              <div className="space-y-2">
                <Badge tone="warning" className="max-w-full wrap-break-word">
                  <Sparkles className="size-3.5 shrink-0" aria-hidden="true" /> {insight.model}
                </Badge>
                <h2 className="text-panel">{periodType === "WEEKLY" ? "Weekly" : "Monthly"} business summary</h2>
                <p className="text-sm text-muted-foreground">
                  Generated on <time dateTime={insight.createdAt}>{formatAdminOrderDate(insight.createdAt)}</time>
                </p>
              </div>
              <div className="grid">
                <p className={`col-start-1 row-start-1 max-w-copy leading-relaxed ${pending ? "invisible" : ""}`}>{insight.insights.summary}</p>
                {pending && <div aria-hidden="true" className="col-start-1 row-start-1 grid content-center gap-2">
                  <Skeleton className="h-3 w-full max-w-copy" />
                  <Skeleton className="h-3 w-2/3 max-w-copy" />
                </div>}
              </div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <KpiTile label="Revenue" value={insight.facts.totalRevenue} format="currency" icon={CircleDollarSign} />
                <KpiTile label="Revenue change" value={insight.facts.revenueChangePercent ?? "—"} format="change"
                  icon={(insight.facts.revenueChangePercent ?? 0) < 0 ? TrendingDown : TrendingUp}
                  detail={insight.facts.revenueChangePercent === null ? "No previous data" : "vs previous period"} />
                <KpiTile label="Paid orders" value={insight.facts.orderCount} icon={ReceiptText} />
                <KpiTile label="Average order" value={insight.facts.averageOrderValue} format="currency" icon={CircleDollarSign} />
              </div>
            </Card>
            <Card className="admin-insight-in space-y-3 p-4 sm:p-5" style={insightDelay(1)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-panel"><Lightbulb aria-hidden="true" className="size-4 text-accent-text" />Top action priorities</h2>
                <div className="flex flex-wrap gap-2 empty:hidden">
                  <AdminFeatureSlots slots={{
                    applyRecommendation: <Button type="button" variant="outline" disabled>Apply recommendation</Button>,
                    buildCombo: <Button type="button" variant="outline" disabled>Build combo</Button>,
                  }} />
                </div>
              </div>
              <ol className="max-w-copy list-decimal space-y-2 pl-5 text-sm marker:font-semibold marker:text-accent-text">
                {insight.insights.priorities.map((priority, index) => <li key={index}>{priority}</li>)}
              </ol>
            </Card>
            {insight.facts.flaggedItems.length ? (
              <section aria-label="Flagged menu items" className="grid items-start gap-4 xl:grid-cols-2">
                {insight.facts.flaggedItems.map((item, index) => {
                  const explanation = insight.insights.items[index];
                  return (
                    <Card key={`${index}-${item.name}`} className="admin-insight-in min-w-0 space-y-2 p-5" style={insightDelay(index + 2)}>
                      <header className="space-y-2">
                        <h2 className="wrap-break-word text-panel">{item.name}</h2>
                        <div className="flex flex-wrap gap-2">
                          {item.reasons.map((reason) => {
                            const { icon: Icon, label } = flags[reason];
                            return <Badge key={reason} tone="warning"><Icon className="size-3.5" aria-hidden="true" />{label}</Badge>;
                          })}
                        </div>
                      </header>
                      <FlaggedDetails>
                        <div className="space-y-1 border-t border-border pt-3 text-sm">
                          <h3 className="font-semibold">Problem</h3>
                          <p className="max-w-copy">{item.problem}</p>
                          <dl className="mt-3 grid grid-cols-2 gap-3 rounded-control bg-muted p-3">
                            <div><dt className="text-muted-foreground">Units sold</dt><dd className="font-semibold">{item.unitsSold}</dd></div>
                            <div><dt className="text-muted-foreground">Price vs category</dt><dd className="font-semibold">{percent(item.priceVsCategoryPercent)}</dd></div>
                            <div><dt className="text-muted-foreground">Units vs prior period</dt><dd className="font-semibold">{percent(item.unitsChangePercent)}</dd></div>
                            {item.marginPercent !== null && <div><dt className="text-muted-foreground">Estimated margin</dt>
                              <dd className="font-semibold">{item.marginPercent}%</dd></div>}
                          </dl>
                        </div>
                        {!!explanation?.suggestions.length && <div className="space-y-2 border-t border-border pt-3 text-sm">
                          <h3 className="font-semibold text-accent-text">AI solution</h3>
                          <ul className="max-w-copy list-disc space-y-1 pl-5 text-muted-foreground">
                            {explanation.suggestions.map((suggestion, suggestionIndex) => <li key={suggestionIndex}>{suggestion}</li>)}
                          </ul>
                        </div>}
                      </FlaggedDetails>
                    </Card>
                  );
                })}
              </section>
            ) : <EmptyState title="No menu items flagged" description={insight.facts.flagNote ?? undefined} />}
          </>
        ) : pending ? (
          <CardSkeleton label="Loading insights" />
        ) : (
          <EmptyState title={emptyHistory ? "No paid sales in this period" : "No insights generated yet"}
            description={emptyHistory ? "Choose another period or come back after completing a paid order." : "Generate an analysis for the selected period."} />
        )}
      </div>
    </div>
  );
}
