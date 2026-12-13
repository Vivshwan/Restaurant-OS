"use client";

import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartAxis, chartTooltip } from "@/components/admin/chart-style";
import { Card } from "@/components/ui/card";
import type { getFeedbackOverview } from "@/services/feedback-admin.service";

const weekMilliseconds = 7 * 86400000;
const weekLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

type Overview = Awaited<ReturnType<typeof getFeedbackOverview>>;

export function FeedbackCharts({ distribution, weeks }: Pick<Overview, "distribution" | "weeks">) {
  const series = weeks.flatMap(({ week, average, count }, index) => {
    const date = Date.parse(week);
    const previous = index ? Date.parse(weeks[index - 1].week) : date;
    const point = { date, average, count };
    return date - previous > weekMilliseconds ? [{ date: previous + weekMilliseconds, average: null, count: 0 }, point] : [point];
  });

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card aria-labelledby="feedback-distribution" className="min-w-0 space-y-4 p-4 sm:p-5">
        <h2 className="text-panel" id="feedback-distribution">Rating distribution</h2>
        <div className="h-60 min-w-0 overflow-hidden rounded-detail focus-within:outline-2 focus-within:outline-ring">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart accessibilityLayer data={distribution} margin={{ top: 22, right: 16, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
              <XAxis dataKey="rating" tickFormatter={(rating) => `${rating} ★`} tickLine={false} axisLine={false} tick={chartAxis} />
              <YAxis allowDecimals={false} width={36} tickLine={false} axisLine={false} tick={chartAxis} />
              <Tooltip contentStyle={chartTooltip} formatter={(value) => [value, "Reviews"]} labelFormatter={(rating) => `${rating} ${Number(rating) === 1 ? "star" : "stars"}`}
                cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                <LabelList dataKey="count" position="top" fill="var(--foreground)" fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card aria-labelledby="feedback-trend" className="min-w-0 space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-panel" id="feedback-trend">Average rating over time</h2>
          <p className="text-sm text-muted-foreground">Weeks start on Monday (IST)</p>
        </div>
        <div className="h-60 min-w-0 overflow-hidden rounded-detail focus-within:outline-2 focus-within:outline-ring">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart accessibilityLayer data={series} margin={{ top: 8, right: 16, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
              <XAxis dataKey="date" type="number" domain={["dataMin", "dataMax"]} ticks={weeks.map(({ week }) => Date.parse(week))}
                minTickGap={24} tickFormatter={(date) => weekLabel.format(date)} tickLine={false} axisLine={false} tick={chartAxis} />
              <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} width={32} tickLine={false} axisLine={false} tick={chartAxis} />
              <Tooltip contentStyle={chartTooltip} formatter={(value) => [`${value} / 5`, "Average rating"]}
                labelFormatter={(date) => `Week of ${weekLabel.format(Number(date))}`} />
              <Line type="linear" dataKey="average" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
