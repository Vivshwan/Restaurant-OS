import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type Role } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { generateOtp, hashOtp, maxOtpAttempts, otpLifetimeMs, otpMatches } from "./crypto";
import { databaseSendLimit, otpIdentifier, otpLock, otpRequestIpHash, upstashSendLimit } from "./limits";
import { getOtpProvider } from "./provider";

const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted };
export type OtpFailure = "otp_invalid" | "otp_expired" | "otp_locked";

export async function issueOtp(request: Request, phone: string) {
  const env = getEnv();
  const { driver, showDemoCode } = getOtpProvider();
  const secret = env.AUTH_SECRET;
  const phoneHash = otpIdentifier(secret, "phone", phone);
  const ipHash = otpRequestIpHash(request, secret);
  const id = randomUUID();
  const code = generateOtp();
  const issued = await prisma.$transaction(async (db) => {
    await otpLock(db, "phone", phoneHash);
    if (!env.UPSTASH_REDIS_REST_URL) await otpLock(db, "ip", ipHash);
    const now = new Date();
    const blocked = env.UPSTASH_REDIS_REST_URL
      ? await upstashSendLimit(phoneHash, ipHash, id)
      : await databaseSendLimit(db, phone, ipHash, now);
    if (blocked) return false;
    await db.otpChallenge.updateMany({ where: { phone, consumedAt: null }, data: { consumedAt: now } });
    await db.otpChallenge.create({ data: {
      id, phone, ipHash, createdAt: now, expiresAt: new Date(now.getTime() + otpLifetimeMs),
      codeHash: hashOtp(secret, id, phone, code),
    } });
    return true;
  }, transactionOptions);
  if (!issued) return null;

  try {
    await driver.sendOtp(phone, code);
  } catch (cause) {
    await prisma.otpChallenge.updateMany({ where: { id, consumedAt: null }, data: { consumedAt: new Date() } });
    throw cause;
  }
  return showDemoCode ? { demoCode: code } : {};
}

type PhoneAccount = { id: string; role: Role; phoneVerifiedAt: Date | null };

export function selectPhoneAccount(accounts: PhoneAccount[]) {
  if (accounts.some(({ role }) => role === "ADMIN")) return { rejected: true } as const;
  const verified = accounts.filter(({ phoneVerifiedAt }) => phoneVerifiedAt);
  if (verified.length > 1) return { rejected: true } as const;
  return { rejected: false, account: verified[0] } as const;
}

export async function verifyOtp(phone: string, code: string, name?: string, signedInId?: string) {
  const secret = getEnv().AUTH_SECRET;
  return prisma.$transaction(async (db) => {
    await otpLock(db, "phone", otpIdentifier(secret, "phone", phone));
    const now = new Date();
    const challenge = await db.otpChallenge.findFirst({ where: { phone }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    if (!challenge || challenge.consumedAt) return { failure: "otp_invalid" } as const;
    if (challenge.expiresAt <= now) return { failure: "otp_expired" } as const;
    if (challenge.attempts >= maxOtpAttempts) return { failure: "otp_locked" } as const;
    if (!otpMatches(challenge.codeHash, hashOtp(secret, challenge.id, phone, code))) {
      const attempts = challenge.attempts + 1;
      await db.otpChallenge.update({ where: { id: challenge.id }, data: { attempts } });
      return { failure: attempts >= maxOtpAttempts ? "otp_locked" : "otp_invalid" } as const;
    }

    await db.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: now } });
    const local = phone.slice(3);
    // Older account forms stored phone numbers in local or formatted notation.
    const accounts = await db.$queryRaw<PhoneAccount[]>`
      SELECT id, role::text AS role, "phoneVerifiedAt" FROM "User"
      WHERE regexp_replace(phone, '[^0-9]', '', 'g') IN (${local}, ${`0${local}`}, ${`91${local}`})
        OR (id = ${signedInId ?? null} AND role = 'CUSTOMER' AND phone IS NULL AND "phoneVerifiedAt" IS NULL)
      FOR UPDATE
    `;
    const selected = selectPhoneAccount(accounts);
    if (selected.rejected) return { failure: "otp_invalid" } as const;

    // An unverified signup phone is not proof of ownership of that password account.
    const account = selected.account ?? accounts.find(({ id }) => id === signedInId);
    const unverifiedDuplicates = accounts.filter(({ id, phoneVerifiedAt }) => id !== account?.id && !phoneVerifiedAt);
    if (unverifiedDuplicates.length) {
      await db.user.updateMany({
        where: { id: { in: unverifiedDuplicates.map(({ id }) => id) }, role: "CUSTOMER", phone, phoneVerifiedAt: null },
        data: { phone: null },
      });
    }
    const data = { phone, phoneVerifiedAt: now };
    const select = { id: true, name: true, role: true } as const;
    const user = account
      ? await db.user.update({ where: { id: account.id, role: "CUSTOMER" }, data, select })
      : await db.user.create({
          data: { ...data, name: name || "Guest", email: `phone-${randomUUID()}@restaurant-os.invalid`, role: "CUSTOMER" },
          select,
        });
    return { user: { ...user, phoneVerified: true } } as const;
  }, transactionOptions);
}
