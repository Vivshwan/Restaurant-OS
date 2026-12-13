import { handleAdminMutation } from "@/lib/admin-mutation";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { getInventoryMappings, saveInventoryMapping } from "@/services/inventory/mappings";
import { inventoryMappingSchema } from "@/validations/inventory";

export function POST(request: Request) {
  return handleAdminMutation(request, inventoryMappingSchema, saveInventoryMapping);
}

export async function GET() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);
  return success(await getInventoryMappings(restaurant.id));
}
