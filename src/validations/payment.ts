import { z } from "zod";
import { orderScopeSchema } from "@/validations/order";

const razorpayOrderId = z.string().max(128).regex(/^order_[a-zA-Z0-9]+$/);
const razorpayPaymentId = z.string().max(128).regex(/^pay_[a-zA-Z0-9]+$/);

export const signatureSchema = z.string().regex(/^[a-fA-F0-9]{64}$/);

export const createPaymentSchema = orderScopeSchema;

const callbackSchema = z.object({
  razorpay_order_id: razorpayOrderId,
  razorpay_payment_id: razorpayPaymentId,
  razorpay_signature: signatureSchema,
});
export const verifyPaymentSchema = orderScopeSchema.extend(callbackSchema.shape);
export type PaymentCallback = z.infer<typeof callbackSchema>;

export const webhookEventSchema = z.object({ event: z.string().min(1) });

export const paymentWebhookSchema = z.object({
  event: z.enum(["payment.captured", "payment.failed"]),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: razorpayPaymentId,
        order_id: razorpayOrderId.nullable(),
        amount: z.number().int().nonnegative(),
        currency: z.string(),
      }),
    }),
  }),
});

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
