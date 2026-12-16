"use client";

import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminChartMotion } from "@/components/admin/admin-chart-motion";
import { chartActiveDot, chartAxis, chartBarCursor, chartColors, chartLineCursor, chartTooltip, chartTooltipText } from "@/components/admin/chart-style";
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

export function SalesCharts({ dailyRevenue, hourlyOrders, revision }: { revision: string; } & Pick<SalesReport, "dailyRevenue" | "hourlyOrders">) {
  const fillId = useId();
  const peakDay = dailyRevenue.reduce((peak, day) => day.revenue > peak.revenue ? day : peak);
  const peakHour = hourlyOrders.reduce((peak, hour) => hour.orders > peak.orders ? hour : peak);
  const firstDay = dailyRevenue[0].date;
  const lastDay = dailyRevenue[dailyRevenue.length - 1].date;
  const days = (lastDay - firstDay) / dayMilliseconds;
  const step = Math.max(1, Math.ceil(days / 5));
  const ticks = Array.from({ length: Math.floor(days / step) + 1 }, (_, index) => firstDay + index * step * dayMilliseconds);
  const domain = days ? [firstDay, lastDay] : [firstDay - dayMilliseconds / 2, firstDay + dayMilliseconds / 2];

  return (
    <AdminChartMotion name="sales" revision={revision}>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card aria-labelledby="daily-revenue-title" className="min-w-0 space-y-4 p-4 sm:p-5">
          <div>
            <h2 className="text-panel" id="daily-revenue-title">Daily revenue trend</h2>
            <p className="text-sm text-muted-foreground">Paid order totals including tax</p>
          </div>
          <div className="h-64 w-full min-w-0 overflow-hidden rounded-detail focus-within:outline-2 focus-within:outline-ring">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart accessibilityLayer data={dailyRevenue} margin={{ top: 22, right: 20, bottom: 4 }}>
                <defs>
                  <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={chartColors.area} stopOpacity={0.24} />
                    <stop offset="100%" stopColor={chartColors.area} stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="3 4" />
                <XAxis dataKey="date" type="number" domain={domain} ticks={ticks} tickFormatter={(date) => dateLabel.format(date)}
                  tickLine={false} axisLine={false} tickMargin={10} minTickGap={16} tick={chartAxis} />
                <YAxis width={56} tickFormatter={(value) => compactCurrency.format(value)} tickLine={false} axisLine={false} tick={chartAxis} />
                <Tooltip isAnimationActive={false} contentStyle={chartTooltip} itemStyle={chartTooltipText} labelStyle={chartTooltipText} formatter={(value) => [formatINR(Number(value)), "Revenue"]}
                  labelFormatter={(label) => dateLabel.format(Number(label))} cursor={chartLineCursor} />
                <Area className="admin-chart-area" type="monotone" dataKey="revenue" stroke={chartColors.series} strokeWidth={2.5} dot={!days}
                  fill={`url(#${fillId})`} activeDot={chartActiveDot} isAnimationActive={false}>
                  {dailyRevenue.length <= 5 && <LabelList dataKey="revenue" position="top" fill={chartColors.label} fontSize={12}
                    formatter={(value) => compactCurrency.format(Number(value))} className="hidden lg:block" />}
                </Area>
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground">Peak on {dateLabel.format(peakDay.date)}: {formatINR(peakDay.revenue)}.</p>
        </Card>
        <Card aria-labelledby="hourly-orders-title" className="min-w-0 space-y-4 p-4 sm:p-5">
          <div>
            <h2 className="text-panel" id="hourly-orders-title">Orders by hour</h2>
            <p className="text-sm text-muted-foreground">Time placed (IST)</p>
          </div>
          <div className="h-64 w-full min-w-0 overflow-hidden rounded-detail focus-within:outline-2 focus-within:outline-ring">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart accessibilityLayer data={hourlyOrders} margin={{ top: 22, right: 16, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke={chartColors.grid} strokeDasharray="3 4" />
                <XAxis dataKey="hour" ticks={hourlyTicks} tickFormatter={hourLabel}
                  tickLine={false} axisLine={false} tickMargin={10} tick={chartAxis} />
                <YAxis width={36} allowDecimals={false} tickLine={false} axisLine={false} tick={chartAxis} />
                <Tooltip isAnimationActive={false} contentStyle={chartTooltip} itemStyle={chartTooltipText} labelStyle={chartTooltipText} formatter={(value) => [value, "Orders"]} labelFormatter={(label) => `${hourLabel(Number(label))} IST`}
                  cursor={chartBarCursor} />
                <Bar className="admin-chart-bar" dataKey="orders" fill={chartColors.series} radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false}>
                  <LabelList valueAccessor={(entry) => entry.payload?.hour === peakHour.hour ? peakHour.orders : null}
                    position="top" fill={chartColors.label} fontSize={12} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground">
            Peak at {hourLabel(peakHour.hour)} IST with {peakHour.orders} {peakHour.orders === 1 ? "paid order" : "paid orders"}.
          </p>
        </Card>
      </div>
    </AdminChartMotion>
  );
}
