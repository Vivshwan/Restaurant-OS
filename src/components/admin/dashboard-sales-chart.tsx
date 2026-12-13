"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartAxis, chartTooltip } from "@/components/admin/chart-style";
import { formatINR } from "@/lib/utils";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1,
});

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function DashboardSalesChart({ data }: { data: { hour: number; revenue: number }[] }) {
  const gradient = useId();
  const maxHour = Math.max(1, data.at(-1)?.hour ?? 0);
  const step = Math.max(1, Math.ceil(maxHour / 5));
  const ticks = Array.from({ length: Math.floor(maxHour / step) + 1 }, (_, index) => index * step);

  return (
    <div className="h-64 w-full min-w-0 rounded-detail focus-within:outline-2 focus-within:outline-ring">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart accessibilityLayer data={data} margin={{ top: 12, right: 14, bottom: 4 }}>
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--success)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--success)" stopOpacity={0.03} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis dataKey="hour" type="number" domain={[0, maxHour]} ticks={ticks} tickFormatter={hourLabel}
            tickLine={false} axisLine={false} tick={chartAxis} tickMargin={8} />
          <YAxis width={55} tickFormatter={(value) => currency.format(value)} tickLine={false} axisLine={false} tick={chartAxis} />
          <Tooltip contentStyle={chartTooltip} formatter={(value) => [formatINR(Number(value)), "Paid revenue"]}
            labelFormatter={(label) => `${hourLabel(Number(label))} IST`} />
          <Area dataKey="revenue" type="linear" stroke="var(--primary)" strokeWidth={2.5}
            fill={`url(#${gradient})`} dot={data.length === 1} activeDot={{ r: 4 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
