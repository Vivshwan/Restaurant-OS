import type { Metadata } from "next";
import { orderChoices } from "@/lib/order-item-display";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import Form from "next/form";
import Link from "next/link";
import { Star } from "lucide-react";
import { FeedbackCharts } from "@/components/admin/feedback-charts";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAdminOrderDate } from "@/lib/admin-orders";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getReportPeriod } from "@/lib/report-period";
import { cn } from "@/lib/utils";
import { getFeedbackOverview, getFeedbackPage } from "@/services/feedback-admin.service";
import { parseFeedbackQuery } from "@/validations/admin-feedback";

export const metadata: Metadata = { title: "Feedback" };

const feedbackPath = "/admin/feedback";
const count = new Intl.NumberFormat("en-IN");
const score = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });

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

  const metrics = overview ? [
    { label: "Average rating", value: overview.average === null ? "—" : `${score.format(overview.average)} / 5` },
    { label: "Total reviews", value: count.format(overview.total) },
    { label: "4–5 star reviews", value: overview.positiveShare === null ? "—" : percent.format(overview.positiveShare) },
    { label: "1–2 star reviews", value: count.format(overview.low) },
  ] : [];

  return (
    <>
      <AdminPageHeader title="Feedback" restaurantName={restaurant.name} />
      <Card className="p-4" aria-label="Feedback filters">
        <Form action={feedbackPath} className="flex flex-wrap items-end gap-3 [&_input[type=date]]:h-10 [&_input[type=date]]:text-sm"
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
              className="h-10 min-w-28 rounded-control border border-control-border bg-card px-3 text-sm">
              <option value="">All ratings</option>
              {(filters.tab === "attention" ? [1, 2] : [1, 2, 3, 4, 5]).map((rating) => (
                <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>
              ))}
            </select>
          </div>
          <label className="flex h-10 items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="comments" value="1" defaultChecked={filters.commentsOnly} className="size-4 accent-primary" />
            With comments only
          </label>
          <Button type="submit" variant="secondary" className="h-10">Apply filters</Button>
        </Form>
        {!filters.dates.success && <p role="alert" className="mt-3 text-sm text-destructive">{filters.dates.error.issues[0].message}</p>}
      </Card>
      {overview && list && (
        <>
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {metrics.map(({ label, value }) => (
              <div key={label} className={cn("min-w-0 space-y-1 rounded-surface border border-border bg-card p-3 sm:p-4",
                label === "Average rating" && "border-primary/25 bg-success-subtle")}>
                <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                <dd className="text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
          {overview.total > 0 && <FeedbackCharts distribution={overview.distribution} weeks={overview.weeks} />}
          <section className="space-y-4" aria-labelledby="feedback-reviews">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-panel" id="feedback-reviews">Reviews</h2>
              <nav aria-label="Review views" className="inline-flex flex-wrap gap-1 rounded-control bg-muted p-1">
                {(["all", "attention"] as const).map((tab) => (
                  <Button key={tab} asChild variant={tab === filters.tab ? "default" : "outline"} className="h-9 border-0">
                    <Link href={href(tab)} aria-current={tab === filters.tab ? "true" : undefined}>
                      {tab === "all" ? "All reviews" : "Needs attention"}
                    </Link>
                  </Button>
                ))}
              </nav>
            </div>
            {list.reviews.length ? (
              <ul className="grid gap-3">
                {list.reviews.map((review) => (
                  <li key={review.id}>
                    <Card className={cn("space-y-2 px-4 py-3", review.rating <= 2 && "border-l-2 border-l-warning bg-warning-subtle")}>
                      <header className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <span role="img" aria-label={`${review.rating} out of 5 stars`} className="flex gap-0.5">
                            {Array.from({ length: 5 }, (_, index) => (
                              <Star key={index} aria-hidden="true" className={cn("size-4",
                                index < review.rating ? "fill-warning text-warning" : "text-muted-foreground")} />
                            ))}
                          </span>
                          <h3 className="font-semibold">Table {review.tableNumber}</h3>
                          {review.rating <= 2 && <StatusBadge tone="warning" label="Low rating" />}
                        </div>
                        <time dateTime={review.timestamp} className="text-sm text-muted-foreground">{formatAdminOrderDate(review.timestamp)}</time>
                      </header>
                      {review.comment?.trim() && <p className="max-w-copy whitespace-pre-wrap wrap-break-word text-sm">{review.comment}</p>}
                      {review.items.length > 0 && <ul aria-label="Items ordered" className="flex flex-wrap gap-2 text-sm">
                        {review.items.map((item) => (
                          <li key={item.id} className="wrap-break-word rounded-detail border border-border bg-card px-2 py-0.5">
                            {item.quantity} × {item.name}
                            <span className="block text-muted-foreground">{orderChoices(item.variantName, item.selectedOptions)}</span>
                          </li>
                        ))}
                      </ul>}
                    </Card>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title={overview.total ? "No matching reviews" : "No reviews in this period"}
              description={overview.total ? "Try changing the review filters." : "Choose another date range to view feedback."} />}
            {list.pages > 1 && (
              <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Review pagination">
                <p className="text-sm text-muted-foreground">Page {list.page} of {list.pages} · {count.format(list.total)} reviews</p>
                <div className="flex gap-2">
                  {list.page > 1 && <Button asChild variant="outline"><Link href={href(filters.tab, list.page - 1)}>Previous</Link></Button>}
                  {list.page < list.pages && <Button asChild variant="outline"><Link href={href(filters.tab, list.page + 1)}>Next</Link></Button>}
                </div>
              </nav>
            )}
          </section>
        </>
      )}
    </>
  );
}
