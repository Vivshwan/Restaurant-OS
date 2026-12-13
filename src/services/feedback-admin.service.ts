import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { reportTimeZone } from "@/lib/report-period";
import { prisma } from "@/lib/prisma";
import { paidOrders, utcTimestamp } from "@/services/report.service";

type FeedbackPeriod = { start: Date; end: Date };
type FeedbackFilters = {
  tab: "all" | "attention";
  rating: number | null;
  commentsOnly: boolean;
  page: number;
};
type RatingBucket = { rating: number; count: number };
type RatingWeek = { week: string; average: number; count: number };

function submittedReviews(restaurantId: string, period: FeedbackPeriod) {
  return Prisma.sql`
    FROM "Feedback" f
    JOIN "Order" o ON o.id = f."orderId"
    WHERE o."restaurantId" = ${restaurantId}
      AND f."createdAt" >= ${utcTimestamp(period.start)}
      AND f."createdAt" < ${utcTimestamp(period.end)}
  `;
}

export async function getFeedbackOverview(restaurantId: string, period: FeedbackPeriod & { previousStart: Date }) {
  const [result] = await prisma.$queryRaw<{ buckets: RatingBucket[]; weeks: RatingWeek[]; previousTotal: bigint }[]>`
    WITH reviews AS (
      SELECT f.rating, date_trunc('week', timezone(${reportTimeZone}, f."createdAt" AT TIME ZONE 'UTC'))::date AS week
      ${submittedReviews(restaurantId, period)}
    ),
    buckets AS (SELECT rating, count(*) AS count FROM reviews GROUP BY rating),
    weeks AS (SELECT week, round(avg(rating), 2) AS average, count(*) AS count FROM reviews GROUP BY week)
    SELECT
      COALESCE((SELECT jsonb_agg(to_jsonb(buckets) ORDER BY rating) FROM buckets), '[]'::jsonb) AS buckets,
      COALESCE((SELECT jsonb_agg(to_jsonb(weeks) ORDER BY week) FROM weeks), '[]'::jsonb) AS weeks,
      (SELECT count(*) ${submittedReviews(restaurantId, { start: period.previousStart, end: period.start })}) AS "previousTotal"
  `;
  const counts = new Map(result.buckets.map(({ rating, count }) => [rating, count]));
  const distribution = Array.from({ length: 5 }, (_, index) => ({ rating: index + 1, count: counts.get(index + 1) ?? 0 }));
  const total = distribution.reduce((sum, bucket) => sum + bucket.count, 0);
  const stars = distribution.reduce((sum, bucket) => sum + bucket.rating * bucket.count, 0);
  const low = (counts.get(1) ?? 0) + (counts.get(2) ?? 0);
  const positive = (counts.get(4) ?? 0) + (counts.get(5) ?? 0);
  return {
    total, previousTotal: Number(result.previousTotal), low, positive, distribution, weeks: result.weeks,
    average: total ? stars / total : null,
    positiveShare: total ? positive / total : null,
  };
}

type Review = {
  id: string;
  rating: number;
  comment: string | null;
  tableNumber: number;
  timestamp: string;
  items: { id: string; name: string; quantity: number; variantName: string | null; selectedOptions: unknown }[];
};
const pageSize = 12;

export async function getFeedbackPage(restaurantId: string, period: FeedbackPeriod, filters: FeedbackFilters) {
  const [result] = await prisma.$queryRaw<{ total: number; page: number; reviews: Review[] }[]>`
    WITH matching AS (
      SELECT f.id, f.rating, f.comment, f."orderId", f."createdAt", o."tableId"
      ${submittedReviews(restaurantId, period)}
        ${filters.rating === null ? Prisma.empty : Prisma.sql`AND f.rating = ${filters.rating}`}
        ${filters.tab === "attention" ? Prisma.sql`AND f.rating <= 2` : Prisma.empty}
        ${filters.commentsOnly ? Prisma.sql`AND f.comment ~ '[^[:space:]]'` : Prisma.empty}
    ),
    totals AS (SELECT count(*) AS total FROM matching),
    pagination AS (
      SELECT total, LEAST(${filters.page}::bigint, GREATEST((total + ${pageSize} - 1) / ${pageSize}, 1)) AS page FROM totals
    ),
    selected AS (
      SELECT * FROM matching ORDER BY "createdAt" DESC, id DESC
      LIMIT ${pageSize} OFFSET (SELECT (page - 1) * ${pageSize} FROM pagination)
    )
    SELECT total::int, page::int, COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', f.id, 'rating', f.rating, 'comment', f.comment, 'tableNumber', t.number,
        'timestamp', to_char(f."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'items', COALESCE((
          SELECT jsonb_agg(jsonb_build_object('id', oi.id, 'name', COALESCE(oi."itemName", m.name), 'quantity', oi.quantity,
            'variantName', oi."variantName", 'selectedOptions', oi."selectedOptions") ORDER BY oi."createdAt", oi.id)
          FROM "OrderItem" oi
          JOIN "MenuItem" m ON m.id = oi."menuItemId" AND m."restaurantId" = ${restaurantId}
          WHERE oi."orderId" = f."orderId"
        ), '[]'::jsonb)
      ) ORDER BY f."createdAt" DESC, f.id DESC)
      FROM selected f JOIN "Table" t ON t.id = f."tableId" AND t."restaurantId" = ${restaurantId}
    ), '[]'::jsonb) AS reviews FROM pagination
  `;
  return { ...result, pages: Math.max(1, Math.ceil(result.total / pageSize)) };
}

// Only restaurant complaint terms from this vocabulary can leave the database for AI analysis.
const complaintVocabulary = {
  wait: ["wait", "waited", "waiting", "delay", "delayed"],
  slow: ["slow", "slowly", "slower"],
  cold: ["cold", "lukewarm"],
  burnt: ["burnt", "burned", "overcooked"],
  undercooked: ["undercooked", "raw"],
  bland: ["bland", "tasteless", "unseasoned"],
  salty: ["salty", "oversalted"],
  greasy: ["greasy", "oily"],
  stale: ["stale", "soggy"],
  rude: ["rude", "impolite"],
  dirty: ["dirty", "unclean"],
  noisy: ["noisy", "loud"],
  expensive: ["expensive", "overpriced", "pricey"],
  portion: ["portion", "portions"],
  missing: ["missing", "forgotten"],
  wrong: ["wrong", "incorrect"],
};

export async function getInsightFeedbackSummary(
  restaurantId: string, period: FeedbackPeriod & { previousStart: Date }, db: Prisma.TransactionClient,
) {
  const vocabulary = Object.entries(complaintVocabulary).flatMap(([word, terms]) =>
    terms.map((term) => Prisma.sql`(${term}::text, ${word}::text)`));
  const [result] = await db.$queryRaw<{
    previousAverage: number | null;
    average: number | null;
    complaintWords: { word: string; reviewCount: number }[];
  }[]>`
    WITH orders AS (${paidOrders(restaurantId, period.previousStart, period.end)}),
    reviews AS (
      SELECT f.id, f.rating, f.comment, o."createdAt" >= ${utcTimestamp(period.start)} AS current_period
      FROM "Feedback" f JOIN orders o ON o.id = f."orderId"
    ),
    vocabulary(term, word) AS (VALUES ${Prisma.join(vocabulary)}),
    complaints AS (
      SELECT v.word, count(DISTINCT r.id) AS reviews
      FROM reviews r
      CROSS JOIN LATERAL regexp_split_to_table(
        lower(regexp_replace(r.comment, '(https?://|www[.])[^[:space:]]+|[^[:space:]<>]+@[^[:space:]<>]+', ' ', 'gi')),
        '[^a-z]+'
      ) AS token(term)
      JOIN vocabulary v ON v.term = token.term
      WHERE r.current_period AND r.rating <= 2
      GROUP BY v.word
      ORDER BY reviews DESC, v.word
      LIMIT 5
    )
    SELECT
      (avg(rating) FILTER (WHERE NOT current_period))::float8 AS "previousAverage",
      (avg(rating) FILTER (WHERE current_period))::float8 AS average,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('word', word, 'reviewCount', reviews) ORDER BY reviews DESC, word)
        FROM complaints), '[]'::jsonb) AS "complaintWords"
    FROM reviews
  `;
  return result;
}
