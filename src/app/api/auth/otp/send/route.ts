import { error, success } from "@/lib/api-response";
import { issueOtp } from "@/lib/otp/challenge";
import { otpResendSeconds } from "@/lib/otp/limits";
import { logServerError } from "@/lib/server-log";
import { otpSendSchema } from "@/validations/otp";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const input = otpSendSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return error("Enter a valid Indian mobile number starting with 6, 7, 8 or 9.", 400);
  try {
    const issued = await issueOtp(request, input.data.phone);
    if (!issued) {
      const response = error("Too many codes requested. Try again later.", 429);
      response.headers.set("Retry-After", String(otpResendSeconds));
      return response;
    }
    const response = success({ resendAfter: otpResendSeconds, ...issued });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (cause) {
    logServerError("Phone OTP send failed", cause);
    return error("Could not send a code. Try again shortly.", 503);
  }
}
