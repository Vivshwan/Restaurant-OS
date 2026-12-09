import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const otpLifetimeMs = 5 * 60 * 1000;
export const maxOtpAttempts = 5;

export function generateOtp() {
  return String(randomInt(1_000_000)).padStart(6, "0");
}

export function hashOtp(secret: string, challengeId: string, phone: string, code: string) {
  const key = createHmac("sha256", secret).update("restaurant-os:otp:challenge").digest();
  return createHmac("sha256", key).update(JSON.stringify([challengeId, phone, code])).digest("hex");
}

export function otpMatches(hash: string, expected: string) {
  return /^[a-f0-9]{64}$/.test(hash) && /^[a-f0-9]{64}$/.test(expected) &&
    timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(expected, "hex"));
}
