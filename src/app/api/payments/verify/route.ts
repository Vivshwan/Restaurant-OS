import { error, success } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { orderAccessWhere } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { logServerError } from "@/lib/server-log";
import { PaymentError, verifyPayment } from "@/services/payment.service";
import { verifyPaymentSchema } from "@/validations/payment";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const blocked = await rateLimit(request, "paymentVerify");
  if (blocked) return blocked;
  const parsed = verifyPaymentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("Invalid payment confirmation details.", 400);

  try {
    const order = await prisma.order.findUnique({
      where: orderAccessWhere(parsed.data, (await auth())?.user), select: { id: true },
    });
    if (!order) return error("Order not found.", 404);
    return success(await verifyPayment(parsed.data));
  } catch (cause) {
    if (cause instanceof PaymentError) return error(cause.message, cause.status);
    logServerError("Razorpay payment verification failed", cause);
    return error("Could not confirm your payment. Check its status again.", 500);
  }
}
