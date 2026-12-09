import { error, success } from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { orderAccessWhere } from "@/lib/order-access";
import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/server-log";
import { orderScopeSchema } from "@/validations/order";

export async function GET(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const query = new URL(request.url).searchParams;
  const scope = orderScopeSchema.safeParse({ orderId, restaurantId: query.get("restaurantId"), tableId: query.get("tableId") });
  if (!scope.success) {
    return error("Provide both restaurantId and tableId to check a table's order.", 400);
  }

  try {
    const order = await prisma.order.findUnique({
      where: orderAccessWhere(scope.data, (await auth())?.user),
      select: { status: true, updatedAt: true },
    });
    const response = order
      ? success({ status: order.status, updatedAt: order.updatedAt.toISOString() })
      : error("Order not found.", 404);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (cause) {
    logServerError("Order status lookup failed", cause);
    return error("Could not load order status.", 500);
  }
}
