import { error, success } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { logServerError } from "@/lib/server-log";
import { OrderError, placeOrder } from "@/services/order.service";
import { orderSchema } from "@/validations/order";

export const maxDuration = 60;

export async function POST(request: Request) {
  const blocked = await rateLimit(request, "orders");
  if (blocked) return blocked;
  const input: unknown = await request.json().catch(() => null);
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return error(parsed.error.issues[0].message, 400);

  try {
    const session = await auth();
    return success(await placeOrder(parsed.data, session?.user.id));
  } catch (cause) {
    if (cause instanceof OrderError) return error(cause.message, cause.status);
    logServerError("Order placement failed", cause);
    return error("Could not place your order. Try again.", 500);
  }
}
