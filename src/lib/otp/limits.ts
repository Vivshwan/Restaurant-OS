import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { Prisma } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";

export const otpResendSeconds = 30;
const hour = 3600;
const day = 24 * hour;
const phoneHourlyLimit = 5;
const phoneDailyLimit = 10;
const ipHourlyLimit = 20;

export function otpIdentifier(secret: string, kind: "ip" | "phone", value: string) {
  return createHmac("sha256", secret).update(`restaurant-os:otp:${kind}:${value}`).digest("hex");
}

export function otpRequestIpHash(request: Request, secret: string) {
  const candidate = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : undefined;
  return otpIdentifier(secret, "ip", candidate && isIP(candidate) ? candidate : "unknown");
}

export async function otpLock(db: Prisma.TransactionClient, type: "phone" | "ip", id: string) {
  await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`restaurant-os:otp:${type}:${id}`}, 0))`;
}

type SendLimits = { recent: number; phoneHour: number; phoneDay: number; ipHour: number };

export function sendLimitReached(counts: SendLimits) {
  return counts.recent > 0 || counts.phoneHour >= phoneHourlyLimit ||
    counts.phoneDay >= phoneDailyLimit || counts.ipHour >= ipHourlyLimit;
}

export async function databaseSendLimit(db: Prisma.TransactionClient, phone: string, ipHash: string, now: Date) {
  const since = (seconds: number) => new Date(now.getTime() - seconds * 1000);
  const [recent, phoneHour, phoneDay, ipHour] = await Promise.all([
    db.otpChallenge.count({ where: { phone, createdAt: { gt: since(otpResendSeconds) } } }),
    db.otpChallenge.count({ where: { phone, createdAt: { gt: since(hour) } } }),
    db.otpChallenge.count({ where: { phone, createdAt: { gt: since(day) } } }),
    db.otpChallenge.count({ where: { ipHash, createdAt: { gt: since(hour) } } }),
  ]);
  return sendLimitReached({ recent, phoneHour, phoneDay, ipHour });
}

const reserveSend = `
local t = redis.call('TIME')
local now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
local recent = now - tonumber(ARGV[2]) * 1000
local hour = now - tonumber(ARGV[3]) * 1000
local day = now - tonumber(ARGV[4]) * 1000
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', day)
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', hour)
if redis.call('ZCOUNT', KEYS[1], '(' .. recent, '+inf') > 0
  or redis.call('ZCOUNT', KEYS[1], '(' .. hour, '+inf') >= tonumber(ARGV[5])
  or redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[6])
  or redis.call('ZCARD', KEYS[2]) >= tonumber(ARGV[7]) then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[1])
redis.call('EXPIRE', KEYS[1], ARGV[4])
redis.call('ZADD', KEYS[2], now, ARGV[1])
redis.call('EXPIRE', KEYS[2], ARGV[3])
return 1
`;

export async function upstashSendLimit(phoneHash: string, ipHash: string, id: string) {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = getEnv();
  if (!url || !token) throw new Error("OTP Redis configuration is incomplete.");
  const result = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", reserveSend, 2,
      `restaurant-os:{otp}:phone:${phoneHash}`, `restaurant-os:{otp}:ip:${ipHash}`,
      id, otpResendSeconds, hour, day, phoneHourlyLimit, phoneDailyLimit, ipHourlyLimit]),
    cache: "no-store",
    signal: AbortSignal.timeout(2000),
  });
  if (!result.ok) throw new Error("OTP rate limiter unavailable.");
  const body: { result?: number } = await result.json();
  if (body.result !== 0 && body.result !== 1) throw new Error("Invalid OTP rate limiter response.");
  return body.result === 0;
}
