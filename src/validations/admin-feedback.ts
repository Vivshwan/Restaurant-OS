import { z } from "zod";
import { reportQuerySchema } from "@/lib/report-period";

const reviewFilters = z.object({
  tab: z.enum(["all", "attention"]).optional().catch(undefined),
  rating: z.enum(["", "1", "2", "3", "4", "5"]).optional().catch(undefined),
  comments: z.literal("1").optional().catch(undefined),
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive()).optional().catch(undefined),
});

export function parseFeedbackQuery(input: Record<string, string | string[] | undefined>) {
  const fields = reviewFilters.parse(input);
  const dates = reportQuerySchema.safeParse({
    period: "monthly",
    from: input.from === "" ? undefined : input.from,
    to: input.to === "" ? undefined : input.to,
  });
  const tab = fields.tab ?? "all";
  const selectedRating = fields.rating ? Number(fields.rating) : null;
  return {
    tab,
    rating: tab === "attention" && selectedRating && selectedRating > 2 ? null : selectedRating,
    commentsOnly: fields.comments === "1",
    page: fields.page ?? 1,
    dates,
  };
}
