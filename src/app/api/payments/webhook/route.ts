import { error, success } from "@/lib/api-response";
import { logServerError } from "@/lib/server-log";
import { handlePaymentWebhook, PaymentError } from "@/services/payment.service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = Buffer.from(await request.arrayBuffer());
    await handlePaymentWebhook(body, request.headers.get("x-razorpay-signature"));
    return success({ received: true });
  } catch (cause) {
    if (cause instanceof PaymentError) return error(cause.message, cause.status);
    logServerError("Razorpay webhook processing failed", cause);
    return error("Could not process the payment event.", 500);
  }
}
