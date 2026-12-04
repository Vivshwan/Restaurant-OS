import { z } from "zod";
import { orderScopeSchema } from "@/validations/order";

export const MAX_FEEDBACK_COMMENT_LENGTH = 500;

export const feedbackSchema = orderScopeSchema.extend({
  rating: z.number({ error: "Choose a rating from 1 to 5." }).int().min(1).max(5),
  comment: z.string().max(MAX_FEEDBACK_COMMENT_LENGTH, "Keep your comment within 500 characters.").trim().optional(),
});
