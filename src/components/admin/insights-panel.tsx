"use client";

import { RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { CardSkeleton } from "@/components/shared/skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatAdminOrderDate } from "@/lib/admin-orders";
import { formatINR } from "@/lib/utils";
import type { CachedInsight } from "@/services/insight.service";
import type { InsightPeriodType, InsightReason } from "@/validations/insight";

const reasonLabels: Record<InsightReason, string> = {
  HIGH_PRICE_LOW_SALES: "High price, low sales",
  DECLINING: "Declining sales",
  LOW_MARGIN: "Low margin",
  OUT_OF_STOCK_OFTEN: "Currently unavailable",
};

const signedPercent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" });

function percent(value: number | null) {
  return value === null ? "—" : signedPercent.format(value / 100);
}

export function InsightsPanel({ periodType, cached }: { periodType: InsightPeriodType; cached: CachedInsight | null }) {
  const [insight, setInsight] = useState(cached);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [emptyHistory, setEmptyHistory] = useState(false);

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
        setEmptyHistory(!result.data.insight);
      }
    } catch {
      setFailure("Could not reach the insights service. Try again.");
    } finally {
      setPending(false);
    }
  }

  const button = (
    <Button type="button" disabled={pending} onClick={() => void generate()}>
      {pending || insight ? <RefreshCw className={`size-4 ${pending ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
        : <Sparkles className="size-4" aria-hidden="true" />}
      {pending ? "Generating insights…" : insight ? "Regenerate" : "Generate insights"}
    </Button>
  );

  return (
    <div className="space-y-4" aria-busy={pending}>
      {failure && <ErrorState title="Couldn’t generate insights" description={failure} />}
      {insight ? (
        <>
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-panel">Summary</h2>
                <p className="text-sm text-muted-foreground">
                  Generated on <time dateTime={insight.createdAt}>{formatAdminOrderDate(insight.createdAt)}</time>
                </p>
                <p className="break-all text-xs text-muted-foreground">{insight.model}</p>
              </div>
              {button}
            </div>
            <p className="max-w-copy leading-relaxed">{insight.insights.summary}</p>
            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
              <div><dt className="text-sm text-muted-foreground">Revenue</dt><dd className="font-semibold">{formatINR(insight.facts.totalRevenue)}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Revenue change</dt><dd className="font-semibold">{percent(insight.facts.revenueChangePercent)}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Paid orders</dt><dd className="font-semibold">{insight.facts.orderCount}</dd></div>
              <div><dt className="text-sm text-muted-foreground">Average order</dt><dd className="font-semibold">{formatINR(insight.facts.averageOrderValue)}</dd></div>
            </dl>
          </Card>
          <Card className="space-y-3 p-5 sm:p-6">
            <h2 className="text-panel">Top priorities</h2>
            <ol className="max-w-copy list-decimal space-y-2 pl-5 text-sm marker:font-semibold marker:text-primary">
              {insight.insights.priorities.map((priority, index) => <li key={index}>{priority}</li>)}
            </ol>
          </Card>
          {insight.facts.flaggedItems.length ? (
            <section aria-label="Flagged menu items" className="grid items-start gap-4 xl:grid-cols-2">
              {insight.facts.flaggedItems.map((item, index) => {
                const explanation = insight.insights.items[index];
                return (
                  <Card key={`${index}-${item.name}`} className="min-w-0 space-y-4 p-5">
                    <header className="space-y-2">
                      <h2 className="wrap-break-word text-panel">{item.name}</h2>
                      <div className="flex flex-wrap gap-2">
                        {item.reasons.map((reason) => <StatusBadge key={reason} tone="warning" label={reasonLabels[reason]} />)}
                      </div>
                    </header>
                    <div className="space-y-1 border-t border-border pt-3 text-sm">
                      <h3 className="font-semibold">Problem</h3>
                      <p className="max-w-copy">{explanation?.problem ?? item.problem}</p>
                    </div>
                    <div className="space-y-2 rounded-control bg-muted p-3 text-sm">
                      <h3 className="font-semibold">Evidence</h3>
                      <dl className="grid grid-cols-2 gap-3">
                      <div><dt className="text-muted-foreground">Units sold</dt><dd className="font-semibold">{item.unitsSold}</dd></div>
                      <div><dt className="text-muted-foreground">Price vs category</dt><dd className="font-semibold">{percent(item.priceVsCategoryPercent)}</dd></div>
                      <div><dt className="text-muted-foreground">Units vs prior period</dt><dd className="font-semibold">{percent(item.unitsChangePercent)}</dd></div>
                      {item.marginPercent !== null && <div><dt className="text-muted-foreground">Estimated margin</dt>
                        <dd className="font-semibold">{item.marginPercent}%</dd></div>}
                      </dl>
                    </div>
                    {!!explanation?.suggestions.length && <div className="space-y-1 text-sm">
                      <h3 className="font-semibold">Suggestions</h3>
                      <ul className="max-w-copy list-disc space-y-1 pl-5 text-muted-foreground">
                        {explanation.suggestions.map((suggestion, suggestionIndex) => <li key={suggestionIndex}>{suggestion}</li>)}
                      </ul>
                    </div>}
                  </Card>
                );
              })}
            </section>
          ) : <EmptyState title="No menu items flagged" description={insight.facts.flagNote ?? undefined} />}
        </>
      ) : pending ? (
        <div className="space-y-3">{button}<CardSkeleton label="Loading insights" /></div>
      ) : (
        <EmptyState title={emptyHistory ? "No paid sales in this period" : "No insights generated yet"}
          description={emptyHistory ? "Choose another period or come back after completing a paid order." : "Generate an analysis for the selected period."}>
          {!emptyHistory && button}
        </EmptyState>
      )}
    </div>
  );
}
