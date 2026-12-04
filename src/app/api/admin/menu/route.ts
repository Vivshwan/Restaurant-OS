import { handleAdminMutation } from "@/lib/admin-mutation";
import { updateAdminMenu } from "@/services/menu-admin.service";
import { menuMutationSchema } from "@/validations/menu";

export function POST(request: Request) {
  return handleAdminMutation(request, menuMutationSchema, updateAdminMenu);
}
