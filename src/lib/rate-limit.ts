import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { error } from "@/lib/api-response";
import { getEnv } from "@/lib/env";
import { logServerError } from "@/lib/server-log";

const limits = {
  signup: { requests: 5, seconds: 600 },
  login: { requests: 12, seconds: 300 },
  orders: { requests: 30, seconds: 60 },
  paymentCreate: { requests: 12, seconds: 60 },
  paymentVerify: { requests: 30, seconds: 60 },
  feedback: { requests: 15, seconds: 60 },
};

const increment = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  return {count, redis.call('TTL', KEYS[1])}
`;

export async function rateLimit(request: Request, action: keyof typeof limits) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token, AUTH_SECRET: secret } = getEnv();
  if (!url || !token) return null;
  const forwarded = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : undefined;
  const address = forwarded && isIP(forwarded) ? forwarded : "unknown";
  const id = createHmac("sha256", secret).update(address).digest("hex");
  const key = `restaurant-os:rate-limit:${action}:${id}`;
  const limit = limits[action];

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", increment, 1, key, limit.seconds]),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) throw new Error("Redis request failed");
    const { result } = await response.json() as { result?: [number, number] };
    if (!Array.isArray(result) || !result.every(Number.isFinite) || result.length !== 2) throw new Error("Invalid Redis response");
    if (result[0] <= limit.requests) return null;
    const blocked = error("Too many requests. Try again shortly.", 429);
    blocked.headers.set("Retry-After", String(Math.max(1, result[1])));
    return blocked;
  } catch (cause) {
    logServerError("Rate limit service unavailable", cause);
    return null;
  }
}
