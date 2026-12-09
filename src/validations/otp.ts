import { z } from "zod";
import { indianPhoneError, normalizeIndianPhone } from "@/lib/phone";

export const otpSendSchema = z.object({
  phone: z.string().max(20).transform((value, ctx) => {
    const phone = normalizeIndianPhone(value);
    if (phone) return phone;
    ctx.addIssue({ code: "custom", message: indianPhoneError });
    return z.NEVER;
  }),
});

export const otpVerifySchema = otpSendSchema.extend({
  code: z.string().regex(/^\d{6}$/),
  name: z.string().trim().max(100).optional(),
});
