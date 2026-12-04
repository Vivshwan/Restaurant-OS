import "server-only";
import Razorpay from "razorpay";
import { getEnv } from "@/lib/env";

let client: Razorpay | undefined;

export function getRazorpayCredentials() {
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret } = getEnv();
  return { keyId, keySecret };
}

export function getRazorpay() {
  const { keyId, keySecret } = getRazorpayCredentials();
  return client ??= new Razorpay({ key_id: keyId, key_secret: keySecret });
}
