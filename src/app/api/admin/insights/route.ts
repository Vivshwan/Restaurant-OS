import { AiError } from "@/lib/ai";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { getInsightPeriod } from "@/lib/insight-period";
import { logServerError } from "@/lib/server-log";
import { getCachedInsights, getInsights, InsightRequestError } from "@/services/insight.service";
import { insightPeriodSchema, insightRequestSchema } from "@/validations/insight";

export const maxDuration = 60;

function sendFailure(cause: unknown) {
  if (cause instanceof InsightRequestError) {
    const response = error(cause.message, cause.status);
    if (cause.retryAfter !== undefined) response.headers.set("Retry-After", String(cause.retryAfter));
    return response;
  }
  logServerError("Admin insights failed", cause);
  if (cause instanceof AiError) {
    const status = cause.code === "RATE_LIMIT" ? 429 : cause.code === "TIMEOUT" ? 504 : 503;
    const response = error(cause.message, status);
    if (cause.details.retryAfter !== undefined) response.headers.set("Retry-After", String(cause.details.retryAfter));
    return response;
  }
  return error("Could not load insights. Try again.", 500);
}

export async function GET(request: Request) {
  try {
    const restaurant = await getAdminRestaurant();
    if (!restaurant) return error("You do not have access to manage this restaurant.", 403);
    const periodType = insightPeriodSchema.safeParse(new URL(request.url).searchParams.get("periodType"));
    if (!periodType.success) return error("Choose a weekly or monthly period.", 400);
    const insight = await getCachedInsights(restaurant.id, periodType.data, getInsightPeriod(periodType.data));
    const response = success({ insight });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (cause) {
    return sendFailure(cause);
  }
}

export async function POST(request: Request) {
  try {
    const restaurant = await getAdminRestaurant();
    if (!restaurant) return error("You do not have access to manage this restaurant.", 403);
    const input = insightRequestSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return error("Send a weekly or monthly period and an optional regenerate flag.", 400);
    const { periodType, regenerate } = input.data;
    const insight = await getInsights(restaurant.id, periodType, getInsightPeriod(periodType), { regenerate });
    return success({ insight });
  } catch (cause) {
    return sendFailure(cause);
  }
}
