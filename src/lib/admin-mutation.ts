import "server-only";
import type { ZodType } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { error, success } from "@/lib/api-response";
import { logServerError } from "@/lib/server-log";

export class AdminMutationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function isPrismaError(cause: unknown, code: string) {
  return cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === code;
}

export async function handleAdminMutation<T>(
  request: Request,
  schema: ZodType<T>,
  mutate: (restaurantId: string, input: T, actor: { userId: string }) => Promise<string>,
  describeFailure?: (cause: unknown) => { message: string; status: number },
) {
  try {
    const restaurant = await getAdminRestaurant();
    if (!restaurant) return error("You do not have access to manage this restaurant.", 403);

    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/json") return error("Send the request as JSON.", 415);

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error(parsed.error.issues[0].message, 400);

    return success({ message: await mutate(restaurant.id, parsed.data, { userId: restaurant.ownerId }) });
  } catch (cause) {
    if (cause instanceof AdminMutationError) return error(cause.message, cause.status);
    if (isPrismaError(cause, "P2025")) return error("This record is outside your restaurant or no longer exists.", 403);
    logServerError("Admin mutation failed", cause);
    const failure = describeFailure?.(cause);
    return error(failure?.message ?? "Could not save your changes. Try again.", failure?.status ?? 500);
  }
}
