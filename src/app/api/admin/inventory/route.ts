import { handleAdminMutation } from "@/lib/admin-mutation";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { getAdminInventory, updateAdminInventory } from "@/services/inventory-admin.service";
import { inventoryMutationSchema } from "@/validations/inventory";

export function POST(request: Request) {
  return handleAdminMutation(request, inventoryMutationSchema, (restaurantId, input, actor) =>
    updateAdminInventory(restaurantId, input, actor.userId));
}

export async function GET() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

  const response = success(await getAdminInventory(restaurant.id, true));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
