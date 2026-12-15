export const chartColors = {
  series: "var(--chart-1)",
  area: "var(--chart-2)",
  grid: "var(--border-subtle)",
  guide: "var(--chart-guide)",
  label: "var(--foreground)",
  surface: "var(--surface)",
};

export const chartAxis = {
  fill: "var(--muted-foreground)",
  fontSize: 12,
};

export const chartTooltip = {
  backgroundColor: chartColors.surface,
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-control)",
  color: chartColors.label,
  fontSize: 12,
};

export const chartTooltipText = { color: chartColors.label };
export const chartLineCursor = { stroke: chartColors.guide, strokeDasharray: "3 4" };
export const chartBarCursor = { fill: "var(--surface-raised)", stroke: chartColors.guide };
export const chartActiveDot = { r: 5, fill: chartColors.series, stroke: chartColors.surface };
