import { handleAdminMutation } from "@/lib/admin-mutation";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { logServerError } from "@/lib/server-log";
import { inventoryOperation } from "@/services/inventory/operations";
import { getInventoryLedger, inventoryLedgerExport, ledgerQuery } from "@/services/inventory/ledger";
import { inventoryOperationSchema } from "@/validations/inventory";

export function POST(request: Request) {
  return handleAdminMutation(request, inventoryOperationSchema, (restaurantId, input, actor) =>
    inventoryOperation(restaurantId, input, actor.userId));
}

export async function GET(request: Request) {
  try {
    const restaurant = await getAdminRestaurant();
    if (!restaurant) return error("You do not have access to manage this restaurant.", 403);
    const parsed = ledgerQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) return error(parsed.error.issues[0].message, 400);
    if (parsed.data.export) return inventoryLedgerExport(restaurant.id, parsed.data);
    const response = success(await getInventoryLedger(restaurant.id, parsed.data));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (cause) {
    logServerError("Inventory movement list failed", cause);
    return error("Could not load inventory movements. Try again.", 500);
  }
}
