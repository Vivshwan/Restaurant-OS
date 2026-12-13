"use client";

import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { chartAxis, chartTooltip } from "@/components/admin/chart-style";
import { Card } from "@/components/ui/card";
import { formatINR } from "@/lib/utils";
import type { SalesReport } from "@/services/report.service";

const dayMilliseconds = 86400000;
const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const compactCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1,
});
const hourlyTicks = [0, 6, 12, 18, 23];

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function SalesCharts({ dailyRevenue, hourlyOrders }: Pick<SalesReport, "dailyRevenue" | "hourlyOrders">) {
  const firstDay = dailyRevenue[0].date;
  const lastDay = dailyRevenue[dailyRevenue.length - 1].date;
  const days = (lastDay - firstDay) / dayMilliseconds;
  const step = Math.max(1, Math.ceil(days / 5));
  const ticks = Array.from({ length: Math.floor(days / step) + 1 }, (_, index) => firstDay + index * step * dayMilliseconds);
  const domain = days ? [firstDay, lastDay] : [firstDay - dayMilliseconds / 2, firstDay + dayMilliseconds / 2];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <Card aria-label="Daily revenue" className="min-w-0 space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-panel">Daily revenue</h2>
          <p className="text-sm text-muted-foreground">Paid order totals including tax</p>
        </div>
        <div className="h-64 w-full min-w-0 overflow-hidden rounded-detail focus-within:outline-2 focus-within:outline-ring">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart accessibilityLayer data={dailyRevenue} margin={{ top: 8, right: 16, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
              <XAxis dataKey="date" type="number" domain={domain} ticks={ticks} tickFormatter={(date) => dateLabel.format(date)}
                tickLine={false} axisLine={false} tickMargin={10} tick={chartAxis} />
              <YAxis width={56} tickFormatter={(value) => compactCurrency.format(value)} tickLine={false} axisLine={false} tick={chartAxis} />
              <Tooltip contentStyle={chartTooltip} formatter={(value) => [formatINR(Number(value)), "Revenue"]}
                labelFormatter={(label) => dateLabel.format(Number(label))} />
              <Line type="linear" dataKey="revenue" stroke="var(--primary)" strokeWidth={2.5} dot={!days}
                activeDot={{ r: 5 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card aria-label="Orders by hour" className="min-w-0 space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-panel">Orders by hour</h2>
          <p className="text-sm text-muted-foreground">Time placed (IST)</p>
        </div>
        <div className="h-64 w-full min-w-0 overflow-hidden rounded-detail focus-within:outline-2 focus-within:outline-ring">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart accessibilityLayer data={hourlyOrders} margin={{ top: 8, right: 16, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
              <XAxis dataKey="hour" ticks={hourlyTicks} tickFormatter={hourLabel}
                tickLine={false} axisLine={false} tickMargin={10} tick={chartAxis} />
              <YAxis width={36} allowDecimals={false} tickLine={false} axisLine={false} tick={chartAxis} />
              <Tooltip contentStyle={chartTooltip} formatter={(value) => [value, "Orders"]} labelFormatter={(label) => `${hourLabel(Number(label))} IST`}
                cursor={{ fill: "var(--muted)" }} />
              <Bar dataKey="orders" fill="var(--primary)" radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
