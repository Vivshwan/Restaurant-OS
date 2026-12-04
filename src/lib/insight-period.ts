import { dayMilliseconds, getReportPeriod, restaurantDate } from "@/lib/report-period";
import type { InsightPeriodType } from "@/validations/insight";

export function getInsightPeriod(periodType: InsightPeriodType, now = new Date()) {
  const yesterday = new Date(now.getTime() - dayMilliseconds);
  return getReportPeriod({ period: periodType === "WEEKLY" ? "weekly" : "monthly" }, yesterday);
}

export function insightPeriodLabel(start: Date, end: Date) {
  return { from: restaurantDate(start), to: restaurantDate(new Date(end.getTime() - 1)) };
}
