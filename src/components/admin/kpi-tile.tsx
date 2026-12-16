import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AdminChartMotion, AdminKpiNumber } from "@/components/admin/admin-chart-motion";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const changeFormat = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });

export function KpiTile({ label, value, format, detail, icon: Icon, change, comparison = "vs yesterday", sparkline, featured = false }: {
  label: string; value: ReactNode; detail?: ReactNode; icon?: LucideIcon;
  format?: Parameters<typeof AdminKpiNumber>[0]["format"];
  change?: number; comparison?: string; sparkline?: readonly number[]; featured?: boolean;
}) {
  const ChangeIcon = change === undefined || change === 0 ? ArrowRight : change > 0 ? ArrowUpRight : ArrowDownRight;
  const color = !change ? "text-muted-foreground" : change > 0 ? "text-success" : "text-destructive";
  const values = sparkline && sparkline.length > 1 ? sparkline : null;
  const min = values ? Math.min(...values) : 0;
  const range = values ? Math.max(...values) - min || 1 : 1;

  return (
    <Card className={cn("relative min-h-26 min-w-0 p-4", featured && "border-accent-text bg-warning-subtle")}>
      <dl className="grid gap-1.5">
        <dt className="flex items-start justify-between gap-2 text-sm text-muted-foreground">
          {label}{Icon && <Icon aria-hidden="true" className={cn("size-4 shrink-0", featured ? "text-accent-text" : "text-muted-foreground")} />}
        </dt>
        <dd className={cn("wrap-break-word text-2xl leading-tight font-semibold tabular-nums", featured && "text-accent-text")}>
          {typeof value === "number" ? <AdminKpiNumber label={label} amount={value} format={format} /> : value}
        </dd>
        {detail && <dd className="wrap-break-word text-xs text-muted-foreground">{detail}</dd>}
        {change !== undefined && (
          <dd className={cn("flex flex-wrap items-center gap-1 text-xs", color)}>
            <ChangeIcon aria-hidden="true" className="size-3.5" /> {changeFormat.format(change)} {comparison}
          </dd>
        )}
      </dl>
      <AdminChartMotion name={`sparkline-${label}`} visible={!!values}>
        <svg viewBox="0 0 96 24" className={cn("admin-chart-area mt-2 h-6 w-24 max-w-full", featured ? "text-chart-1" : "text-chart-2")} aria-hidden="true">
          <polyline points={values?.map((value, index) => `${2 + index * 92 / (values.length - 1)},${22 - (value - min) * 20 / range}`).join(" ")}
            fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      </AdminChartMotion>
    </Card>
  );
}
