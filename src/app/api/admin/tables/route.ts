import { handleAdminMutation } from "@/lib/admin-mutation";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { getAdminTableActivity } from "@/services/order-admin.service";
import { updateAdminTables } from "@/services/table.service";
import { tableMutationSchema } from "@/validations/table";

export async function GET() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

  const response = success(await getAdminTableActivity(restaurant.id));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function POST(request: Request) {
  return handleAdminMutation(request, tableMutationSchema, updateAdminTables);
}
