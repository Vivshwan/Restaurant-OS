import "server-only";
import { getEnv } from "@/lib/env";
import { mockOtp } from "./mock";
import { msg91Otp } from "./msg91";

export interface OtpProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

let driver: OtpProvider | undefined;

export function getOtpProvider() {
  const env = getEnv();
  const mock = env.OTP_PROVIDER !== "msg91";
  driver ??= mock ? mockOtp : msg91Otp(env.MSG91_AUTH_KEY!, env.MSG91_TEMPLATE_ID!, env.MSG91_SENDER_ID);
  return { driver, showDemoCode: mock && env.OTP_SHOW_DEMO_CODE };
}
