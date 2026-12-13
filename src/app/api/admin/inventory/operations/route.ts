import { handleAdminMutation } from "@/lib/admin-mutation";
import { inventoryOperation } from "@/services/inventory/operations";
import { inventoryOperationSchema } from "@/validations/inventory";

export function POST(request: Request) {
  return handleAdminMutation(request, inventoryOperationSchema, inventoryOperation);
}
