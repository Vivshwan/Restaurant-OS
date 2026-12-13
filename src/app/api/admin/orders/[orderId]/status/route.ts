import { Prisma } from "@/generated/prisma/client";
import { handleAdminMutation } from "@/lib/admin-mutation";
import { updateAdminOrderStatus } from "@/services/order-admin.service";
import { orderStatusUpdateSchema } from "@/validations/order-admin";

export function PATCH(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  return handleAdminMutation(request, orderStatusUpdateSchema, async (restaurantId, { status, stockAction }, actor) => {
    const { orderId } = await params;
    return updateAdminOrderStatus(restaurantId, orderId, status, stockAction, actor.userId);
  }, describeStatusFailure);
}

function describeStatusFailure(cause: unknown) {
  const code = cause instanceof Prisma.PrismaClientKnownRequestError ? cause.code
    : cause instanceof Prisma.PrismaClientInitializationError ? cause.errorCode : undefined;

  switch (code) {
    case "P2021":
    case "P2022":
      return { message: "The database schema is out of date. Apply the pending Prisma migration before changing order status.", status: 503 };
    case "P1001":
    case "P1002":
    case "P1017":
    case "P2024":
      return { message: "The database is temporarily unavailable. Try changing the order status again shortly.", status: 503 };
    case "P2028":
    case "P2034":
      return { message: "The order update could not finish. Refresh the board and try again.", status: 409 };
    default:
      return { message: "Could not update the order status. Try again.", status: 500 };
  }
}
