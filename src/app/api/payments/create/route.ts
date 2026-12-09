import { error, success } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { orderAccessWhere } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { logServerError } from "@/lib/server-log";
import { createPayment, PaymentError } from "@/services/payment.service";
import { createPaymentSchema } from "@/validations/payment";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const blocked = await rateLimit(request, "paymentCreate");
  if (blocked) return blocked;
  const parsed = createPaymentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("Provide a valid restaurant, table, and order.", 400);

  try {
    const order = await prisma.order.findUnique({
      where: orderAccessWhere(parsed.data, (await auth())?.user), select: { id: true },
    });
    if (!order) return error("Order not found.", 404);
    return success(await createPayment(parsed.data));
  } catch (cause) {
    if (cause instanceof PaymentError) return error(cause.message, cause.status);
    logServerError("Razorpay order creation failed", cause);
    return error("Could not start checkout. Try again.", 500);
  }
}
