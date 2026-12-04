import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { countLowStock } from "@/services/inventory-admin.service";

export async function GET() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

  const response = success({ count: await countLowStock(restaurant.id) });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
