import { z } from "zod";
import { handleAdminMutation } from "@/lib/admin-mutation";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { getInventoryReport, syncCostPrices } from "@/services/inventory/reporting";

export async function GET() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);
  return success(await getInventoryReport(restaurant.id));
}

export function POST(request: Request) {
  return handleAdminMutation(request, z.object({ action: z.literal("syncCostPrices"), confirm: z.literal(true) }), syncCostPrices);
}
