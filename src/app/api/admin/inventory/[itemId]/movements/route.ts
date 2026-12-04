import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { getStockMovements } from "@/services/inventory-admin.service";
import { movementCursorSchema } from "@/validations/inventory";

export async function GET(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

  const cursor = movementCursorSchema.safeParse(new URL(request.url).searchParams.get("before"));
  if (!cursor.success) return error("The movement history cursor is invalid.", 400);
  const { itemId } = await params;
  const history = await getStockMovements(restaurant.id, itemId, cursor.data);
  if (!history) return error("Inventory item or movement not found in your restaurant.", 404);

  const response = success(history);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
