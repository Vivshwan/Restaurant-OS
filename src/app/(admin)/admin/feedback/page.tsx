import type { Metadata } from "next";
import { orderChoices } from "@/lib/order-item-display";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import Form from "next/form";
import Link from "next/link";
import { CircleAlert, Download, MessageSquare, Star, ThumbsDown, ThumbsUp } from "lucide-react";
import { AdminFeatureSlots } from "@/components/admin/admin-feature-slots";
import { AdminRows } from "@/components/admin/admin-rows";
import { AdminTable } from "@/components/admin/admin-table";
import { KpiTile } from "@/components/admin/kpi-tile";
import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FeedbackCharts } from "@/components/admin/feedback-charts";
import { AdminChartMotion } from "@/components/admin/admin-chart-motion";
import type { CSSProperties } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAdminOrderDate } from "@/lib/admin-orders";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { formatReportRange, getReportPeriod } from "@/lib/report-period";
import { cn } from "@/lib/utils";
import { getFeedbackOverview, getFeedbackPage } from "@/services/feedback-admin.service";
import { parseFeedbackQuery } from "@/validations/admin-feedback";

export const metadata: Metadata = { title: "Feedback" };

const feedbackPath = "/admin/feedback";
const count = new Intl.NumberFormat("en-IN");
const score = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export default async function FeedbackPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Feedback" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;

  const filters = parseFeedbackQuery(await searchParams);
  const period = getReportPeriod(filters.dates.success ? filters.dates.data : { period: "monthly" });
  const [overview, list] = filters.dates.success ? await Promise.all([
    getFeedbackOverview(restaurant.id, period),
    getFeedbackPage(restaurant.id, period, filters),
  ]) : [null, null];

  function href(tab: typeof filters.tab, page = 1) {
    const params = new URLSearchParams({ from: period.from, to: period.to });
    if (tab === "attention") params.set("tab", tab);
    if (filters.rating && (tab === "all" || filters.rating <= 2)) params.set("rating", String(filters.rating));
    if (filters.commentsOnly) params.set("comments", "1");
    if (page > 1) params.set("page", String(page));
    return `${feedbackPath}?${params}`;
  }

  const reviewChange = overview?.previousTotal
    ? (overview.total - overview.previousTotal) / overview.previousTotal : undefined;
  const exportRows = list?.reviews.length ? [
    ["Table", "Comment", "Rating", "Date and time (IST)"],
    ...list.reviews.map((review) => [review.tableNumber, review.comment ?? "", review.rating, formatAdminOrderDate(review.timestamp)]),
  ].map((row) => row.map(csvCell).join(",")).join("\r\n") : null;

  return (
    <>
      <Card className="p-4" aria-label="Feedback filters">
        <Form data-admin-chart-filter action={feedbackPath} className="flex flex-wrap items-end gap-3 [&_input[type=date]]:h-11 [&_input[type=date]]:text-sm"
          key={`${filters.tab}:${filters.rating}:${filters.commentsOnly}:${period.from}:${period.to}`}>
          {filters.tab === "attention" && <input type="hidden" name="tab" value="attention" />}
          <div className="grid gap-2">
            <Label htmlFor="feedback-from">From</Label>
            <Input type="date" id="feedback-from" name="from" defaultValue={period.from} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="feedback-to">To</Label>
            <Input type="date" id="feedback-to" name="to" defaultValue={period.to} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="feedback-rating">Rating</Label>
            <select id="feedback-rating" name="rating" defaultValue={filters.rating ?? ""}
              className="h-11 min-w-28 rounded-control border border-control-border bg-card px-3 text-sm">
              <option value="">All ratings</option>
              {(filters.tab === "attention" ? [1, 2] : [1, 2, 3, 4, 5]).map((rating) => (
                <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>
              ))}
            </select>
          </div>
          <label className="flex h-11 items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="comments" value="1" defaultChecked={filters.commentsOnly} className="size-4 accent-admin-active" />
            With comments only
          </label>
          <Button type="submit" variant="outline" className="h-11">Apply filters</Button>
          {exportRows && <AdminFeatureSlots slots={{ feedbackCsv: (
            <Button asChild className="ml-auto">
              <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(exportRows)}`}
                download={`reviews-${period.from}-to-${period.to}-page-${list?.page}.csv`}
                aria-label="Export reviews CSV for this page" title="Export reviews on this page">
                <Download className="size-4" aria-hidden="true" /> Export reviews CSV
              </a>
            </Button>
          ) }} />}
        </Form>
        {!filters.dates.success && <p role="alert" className="mt-3 text-sm text-destructive">{filters.dates.error.issues[0].message}</p>}
      </Card>
      <AdminPageHeader title="Feedback" restaurantName={restaurant.name} description={formatReportRange(period)} />
      {overview && list && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiTile label="Average rating" value={overview.average ?? "—"} format="rating"
              icon={Star} featured detail={<AdminChartMotion name="feedback-average-stars" visible={overview.average !== null}>
                {overview.average !== null && <RatingStars rating={overview.average} showNumber={false} />}
              </AdminChartMotion>} />
            <KpiTile label="Total reviews" value={overview.total} format="count" icon={MessageSquare}
              change={reviewChange} comparison="vs previous period" />
            <KpiTile label="Positive reviews" value={overview.positiveShare ?? "—"} format="percent"
              icon={ThumbsUp} detail={`${count.format(overview.positive)} reviews with 4 or 5 stars`} />
            <KpiTile label="Critical reviews" value={overview.low} format="count" icon={ThumbsDown}
              detail={overview.low > 0 && <span className="inline-flex items-center gap-1 text-destructive">
                <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" /> Action required
              </span>} />
          </div>
          <FeedbackCharts revision={`${period.from}:${period.to}`} visible={overview.total > 0} distribution={overview.distribution} weeks={overview.weeks} />
          <Card className="min-w-0 overflow-hidden" aria-labelledby="feedback-reviews">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
              <h2 className="text-panel" id="feedback-reviews">Recent comments and actionable feedback</h2>
              <nav aria-label="Review views" className="inline-flex flex-wrap gap-1 rounded-control bg-muted p-1">
                {(["all", "attention"] as const).map((tab) => (
                  <Button key={tab} asChild variant={tab === filters.tab ? "default" : "outline"} className="h-11 border-0">
                    <Link href={href(tab)} aria-current={tab === filters.tab ? "true" : undefined}>
                      {tab === "all" ? "All reviews" : "Needs attention"}
                    </Link>
                  </Button>
                ))}
              </nav>
            </div>
            {list.reviews.length ? (
              <AdminTable aria-label="Recent comments and actionable feedback" stacked>
                <TableHeader><TableRow>
                  <TableHead>Table</TableHead><TableHead>Comment</TableHead><TableHead>Rating</TableHead><TableHead>Date and time</TableHead>
                </TableRow></TableHeader>
                <AdminRows name="Recent comments and actionable feedback">
                  {list.reviews.map((review) => (
                    <TableRow key={review.id} className={cn(review.rating <= 2 && "bg-danger-subtle/40")}>
                      <TableCell className="whitespace-nowrap font-semibold">Table {review.tableNumber}</TableCell>
                      <TableCell className="w-full max-md:w-auto">
                        <p className="max-w-copy whitespace-pre-wrap wrap-break-word">{review.comment?.trim() || "No comment"}</p>
                        {review.items.length > 0 && <details className="mt-1 text-xs text-muted-foreground">
                          <summary className="w-fit cursor-pointer rounded-detail py-1">Items ordered</summary>
                          <ul className="space-y-1 py-1">
                            {review.items.map((item) => <li key={item.id}>
                              {item.quantity} × {item.name} <span>{orderChoices(item.variantName, item.selectedOptions)}</span>
                            </li>)}
                          </ul>
                        </details>}
                      </TableCell>
                      <TableCell>
                        <RatingStars rating={review.rating} row />
                        {review.rating <= 2 && <StatusBadge tone="danger" label="Low rating" className="mt-1 whitespace-nowrap" />}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        <time dateTime={review.timestamp}>{formatAdminOrderDate(review.timestamp)}</time>
                      </TableCell>
                    </TableRow>
                  ))}
                </AdminRows>
              </AdminTable>
            ) : <EmptyState title={overview.total ? "No matching reviews" : "No reviews in this period"}
              description={overview.total ? "Try changing the review filters." : "Choose another date range to view feedback."} />}
            {list.pages > 1 && (
              <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4" aria-label="Review pagination">
                <p className="text-sm text-muted-foreground">Page {list.page} of {list.pages} · {count.format(list.total)} reviews</p>
                <div className="flex gap-2">
                  {list.page > 1 && <Button asChild variant="outline"><Link href={href(filters.tab, list.page - 1)}>Previous</Link></Button>}
                  {list.page < list.pages && <Button asChild variant="outline"><Link href={href(filters.tab, list.page + 1)}>Next</Link></Button>}
                </div>
              </nav>
            )}
          </Card>
        </>
      )}
    </>
  );
}

function RatingStars({ rating, showNumber = true, row = false }: { rating: number; showNumber?: boolean; row?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs">
      <span aria-hidden="true" className="flex gap-0.5">
        {Array.from({ length: 5 }, (_, index) => (
          <Star key={index} className={cn("size-3.5",
            index < Math.round(rating) ? "admin-rating-fill fill-accent-text text-accent-text" : "text-muted-foreground",
            row && "admin-rating-row")} style={{ "--admin-star-delay": `${index * 40}ms` } as CSSProperties} />
        ))}
      </span>
      {showNumber && <span className="whitespace-nowrap tabular-nums">{score.format(rating)} / 5</span>}
    </span>
  );
}

function csvCell(value: string | number) {
  const text = String(value);
  const safe = typeof value === "string" && /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@])/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
