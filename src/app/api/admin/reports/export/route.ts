import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error } from "@/lib/api-response";
import { getReportPeriod, reportQuerySchema } from "@/lib/report-period";
import { getReportItemSales } from "@/services/report.service";

export const maxDuration = 60;

function csvCell(value: string | number, isText = false) {
  const text = String(value);
  const safe = isText && /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@])/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(request: Request) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

  const query = reportQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return error(query.error.issues[0].message, 400);

  const period = getReportPeriod(query.data);
  const { items } = await getReportItemSales(restaurant.id, period);
  const header = ["Menu item", "Category", "Units sold", "Item revenue (INR)", "Estimated profit (INR)"];
  const rows = items.map((item) => [
    csvCell(item.name, true), csvCell(item.category, true), csvCell(item.units),
    csvCell(item.revenue), csvCell(item.estimatedProfit ?? ""),
  ].join(","));

  return new Response([header.map((label) => csvCell(label)).join(","), ...rows, ""].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="item-sales-${period.from}-to-${period.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
