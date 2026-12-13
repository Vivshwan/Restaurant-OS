import { z } from "zod";

export const reportTimeZone = "Asia/Kolkata";
export const dayMilliseconds = 24 * 60 * 60 * 1000;

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: reportTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
});

export function restaurantDate(date: Date) {
  return localDate.format(date);
}

export function reportDayStart(date: string) {
  return new Date(`${date}T00:00:00+05:30`);
}

const reportDate = z.iso.date().refine((date) => !date.startsWith("0000"), "Enter a valid date.");

export const reportQuerySchema = z.object({
  period: z.enum(["weekly", "monthly"]).default("weekly"),
  from: reportDate.optional(),
  to: reportDate.optional(),
}).refine(
  ({ from, to }) => (!from && !to) || (!!from && !!to && from <= to),
  "Enter both dates, with the end date on or after the start date.",
);

export function getReportPeriod(query: z.infer<typeof reportQuerySchema>, now = new Date()) {
  const to = query.to ?? restaurantDate(now);
  const defaultDays = query.period === "weekly" ? 7 : 30;
  const from = query.from ?? restaurantDate(new Date(reportDayStart(to).getTime() - (defaultDays - 1) * dayMilliseconds));
  const start = reportDayStart(from);
  const end = new Date(reportDayStart(to).getTime() + dayMilliseconds);
  const previousStart = new Date(start.getTime() - (end.getTime() - start.getTime()));

  return { period: query.period, from, to, start, end, previousStart };
}

export type ReportPeriod = ReturnType<typeof getReportPeriod>;

const rangeDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: reportTimeZone,
});

export function formatReportRange({ from, to }: Pick<ReportPeriod, "from" | "to">) {
  return `${rangeDate.formatRange(reportDayStart(from), reportDayStart(to))} (IST)`;
}
