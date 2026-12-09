import { PaymentStatus } from "@/generated/prisma/enums";
import { error, success } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { orderAccessWhere } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { logServerError } from "@/lib/server-log";
import { feedbackSchema } from "@/validations/feedback";

export async function POST(request: Request) {
  const blocked = await rateLimit(request, "feedback");
  if (blocked) return blocked;
  const parsed = feedbackSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error(parsed.error.issues[0].message, 400);

  const { orderId, restaurantId, tableId, rating, comment } = parsed.data;
  try {
    const order = await prisma.order.findUnique({
      where: orderAccessWhere({ orderId, restaurantId, tableId }, (await auth())?.user),
      select: {
        payments: { where: { status: PaymentStatus.PAID }, select: { id: true }, take: 1 },
        feedback: { select: { id: true } },
      },
    });
    if (!order) return error("Order not found.", 404);
    if (!order.payments.length) return error("Pay for this order before leaving feedback.", 403);
    if (order.feedback) return error("Feedback has already been submitted for this order.", 409);

    // The unique index also protects against simultaneous submissions for the same order.
    const { count } = await prisma.feedback.createMany({
      data: [{ orderId, rating, comment: comment || null }],
      skipDuplicates: true,
    });
    if (!count) return error("Feedback has already been submitted for this order.", 409);
    return success({ submitted: true }, 201);
  } catch (cause) {
    logServerError("Feedback submission failed", cause);
    return error("Could not submit your feedback. Try again.", 500);
  }
}
