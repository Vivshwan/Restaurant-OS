import { z } from "zod";

export const MAX_TABLE_NUMBER = 2147483647;

export const tableMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), number: z.number().int().min(1, "Enter a positive table number.").max(MAX_TABLE_NUMBER) }),
  z.object({ action: z.literal("delete"), id: z.string().trim().min(1).max(128) }),
]);

export type TableMutation = z.infer<typeof tableMutationSchema>;
