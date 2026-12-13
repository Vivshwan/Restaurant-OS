import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { z } from "zod";
import { getFullStockMovements, getStockMovements } from "@/services/inventory-admin.service";
import { movementCursorSchema } from "@/validations/inventory";

export async function GET(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

  const paramsQuery = new URL(request.url).searchParams;
  const query = z.object({ before: movementCursorSchema, all: z.literal("true").nullable() }).safeParse({
    before: paramsQuery.get("before"), all: paramsQuery.get("all"),
  });
  if (!query.success) return error("The movement history query is invalid.", 400);
  const { itemId } = await params;
  const readHistory = query.data.all ? getFullStockMovements : getStockMovements;
  const history = await readHistory(restaurant.id, itemId, query.data.before);
  if (!history) return error("Inventory item or movement not found in your restaurant.", 404);

  const response = success(history);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
