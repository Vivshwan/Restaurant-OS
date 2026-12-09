import { beforeEach, expect, test, vi } from "vitest";
import { normalizeIndianPhone, maskIndianPhone } from "@/lib/phone";
import { generateOtp, hashOtp, otpMatches, maxOtpAttempts } from "@/lib/otp/crypto";
import { issueOtp, verifyOtp } from "@/lib/otp/challenge";
import { sendLimitReached } from "@/lib/otp/limits";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  send: vi.fn(),
  invalidate: vi.fn(),
  env: { AUTH_SECRET: "test-secret", UPSTASH_REDIS_REST_URL: undefined as string | undefined, UPSTASH_REDIS_REST_TOKEN: undefined as string | undefined },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction, otpChallenge: { updateMany: mocks.invalidate } } }));
vi.mock("@/lib/env", () => ({ getEnv: () => mocks.env }));
vi.mock("@/lib/otp/provider", () => ({ getOtpProvider: () => ({ driver: { sendOtp: mocks.send }, showDemoCode: false }) }));

const phone = "+919876543210";
const code = "012345";
const id = "test-challenge";

function fixture(overrides: { attempts?: number; expiresAt?: Date } = {}, role: "ADMIN" | "CUSTOMER" = "CUSTOMER") {
  const challenge = { id, attempts: 0, consumedAt: null as Date | null, expiresAt: new Date(Date.now() + 60_000),
    codeHash: hashOtp(mocks.env.AUTH_SECRET, id, phone, code), ...overrides };
  const db = {
    $queryRaw: vi.fn().mockResolvedValueOnce([]).mockResolvedValue([{ id: "account", role, phoneVerifiedAt: null }]),
    otpChallenge: {
      findFirst: vi.fn(async () => challenge),
      update: vi.fn(async ({ data }) => Object.assign(challenge, data)),
      updateMany: vi.fn(),
      create: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
    },
    user: {
      update: vi.fn().mockResolvedValue({ id: "account", role, name: "Test guest" }), updateMany: vi.fn(),
      create: vi.fn().mockResolvedValue({ id: "new-account", role: "CUSTOMER", name: "Test guest" }),
    },
  };
  mocks.transaction.mockImplementation((run) => run(db));
  return { db, challenge };
}

beforeEach(() => vi.clearAllMocks());

test.each(["9876543210", "+919876543210", "09876543210"])("normalizes %s", (number) => {
  expect(normalizeIndianPhone(number)).toBe(phone);
  expect(maskIndianPhone(phone)).toBe("+91 XXXXXX3210");
});

test.each(["1234567890", "919876543210", "+129876543210", "98765 43210", "98765432101", ""])("rejects %s", (number) => {
  expect(normalizeIndianPhone(number)).toBeNull();
});

test("generates six digits and binds the HMAC to the code, phone, secret and challenge", () => {
  expect(generateOtp()).toMatch(/^\d{6}$/);
  const hash = hashOtp(mocks.env.AUTH_SECRET, id, phone, code);
  expect(otpMatches(hash, hash)).toBe(true);
  expect(otpMatches(hash, hashOtp(mocks.env.AUTH_SECRET, "other", phone, code))).toBe(false);
  expect(otpMatches(hash, hashOtp(mocks.env.AUTH_SECRET, id, "+919876543211", code))).toBe(false);
  expect(otpMatches(hash, hashOtp("different-secret", id, phone, code))).toBe(false);
  expect(otpMatches(hash, hashOtp(mocks.env.AUTH_SECRET, id, phone, "123456"))).toBe(false);
  expect(otpMatches(hash, "malformed")).toBe(false);
});

test("rejects an expired challenge without updating an account", async () => {
  const { db } = fixture({ expiresAt: new Date(0) });
  await expect(verifyOtp(phone, code)).resolves.toEqual({ failure: "otp_expired" });
  expect(db.user.update).not.toHaveBeenCalled();
});

test("locks the challenge after five wrong attempts even with the correct code", async () => {
  const { challenge } = fixture({ attempts: maxOtpAttempts - 1 });
  await expect(verifyOtp(phone, "999999")).resolves.toEqual({ failure: "otp_locked" });
  expect(challenge.attempts).toBe(5);
  await expect(verifyOtp(phone, code)).resolves.toEqual({ failure: "otp_locked" });
});

test("consumes a valid challenge once and verifies its customer", async () => {
  const { db, challenge } = fixture();
  await expect(verifyOtp(phone, code, undefined, "account")).resolves.toMatchObject({ user: { id: "account", phoneVerified: true } });
  expect(challenge.consumedAt).toBeInstanceOf(Date);
  await expect(verifyOtp(phone, code)).resolves.toEqual({ failure: "otp_invalid" });
  expect(db.user.update).toHaveBeenCalledTimes(1);
});

test("does not give a phone holder access to a different unverified password account", async () => {
  const { db } = fixture();
  await expect(verifyOtp(phone, code)).resolves.toMatchObject({ user: { id: "new-account", phoneVerified: true } });
  expect(db.user.update).not.toHaveBeenCalled();
  expect(db.user.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ phone }) }));
});

test("refuses an ADMIN phone and consumes the challenge without creating a customer", async () => {
  const { db, challenge } = fixture({}, "ADMIN");
  await expect(verifyOtp(phone, code)).resolves.toEqual({ failure: "otp_invalid" });
  expect(challenge.consumedAt).toBeInstanceOf(Date);
  expect(db.user.create).not.toHaveBeenCalled();
  expect(db.user.update).not.toHaveBeenCalled();
});

test("rotates challenges and sends the code without persisting or returning it", async () => {
  const { db } = fixture();
  await expect(issueOtp(new Request("http://localhost"), phone)).resolves.toEqual({});
  expect(db.otpChallenge.updateMany).toHaveBeenCalledWith({ where: { phone, consumedAt: null }, data: { consumedAt: expect.any(Date) } });
  const [calledPhone, sentCode] = mocks.send.mock.calls[0];
  expect(calledPhone).toBe(phone);
  const [{ data: stored }] = db.otpChallenge.create.mock.calls[0];
  expect(stored.expiresAt.getTime() - stored.createdAt.getTime()).toBe(300_000);
  expect(stored.codeHash).toBe(hashOtp(mocks.env.AUTH_SECRET, stored.id, phone, sentCode));
  expect(stored).not.toHaveProperty("code");
});

test.each([
  { recent: 1 }, { phoneHour: 5 }, { phoneDay: 10 }, { ipHour: 20 },
])("blocks sends at the configured boundary %j", (limit) => {
  const belowLimits = { recent: 0, phoneHour: 4, phoneDay: 9, ipHour: 19 };
  expect(sendLimitReached(belowLimits)).toBe(false);
  expect(sendLimitReached({ ...belowLimits, ...limit })).toBe(true);
});

test("does not create or send a challenge when the database fallback blocks it", async () => {
  const { db } = fixture();
  db.otpChallenge.count.mockResolvedValueOnce(1);
  await expect(issueOtp(new Request("http://localhost"), phone)).resolves.toBeNull();
  expect(db.otpChallenge.create).not.toHaveBeenCalled();
  expect(mocks.send).not.toHaveBeenCalled();
});

test("uses Upstash instead of database counts when configured", async () => {
  const { db } = fixture();
  mocks.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
  mocks.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const request = vi.fn().mockResolvedValue(Response.json({ result: 0 }));
  vi.stubGlobal("fetch", request);
  try {
    await expect(issueOtp(new Request("http://localhost"), phone)).resolves.toBeNull();
    expect(db.otpChallenge.count).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
    const command = JSON.parse(request.mock.calls[0][1].body);
    expect(command[0]).toBe("EVAL");
    expect(command.slice(-6)).toEqual([30, 3600, 86400, 5, 10, 20]);
    expect(command[3]).not.toContain(phone);
  } finally {
    vi.unstubAllGlobals();
    mocks.env.UPSTASH_REDIS_REST_URL = undefined;
    mocks.env.UPSTASH_REDIS_REST_TOKEN = undefined;
  }
});
