import { handleAdminMutation } from "@/lib/admin-mutation";
import { recordCounterPayment } from "@/services/order-admin.service";
import { cashPaymentSchema } from "@/validations/order-admin";

export function POST(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  return handleAdminMutation(request, cashPaymentSchema, async (restaurantId, { total }) => {
    const { orderId } = await params;
    return recordCounterPayment(restaurantId, orderId, total);
  });
}
