import { expect, test, vi } from "vitest";
import { handlePaymentWebhook, verifyPayment } from "@/services/payment.service";

const findPayment = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { payment: { findFirst: findPayment } } }));
vi.mock("@/lib/env", () => ({ getEnv: () => ({ RAZORPAY_WEBHOOK_SECRET: "fixture-webhook-secret" }) }));
vi.mock("@/lib/razorpay", () => ({
  getRazorpayCredentials: () => ({ keySecret: "fixture-payment-secret" }),
  getRazorpay: vi.fn(() => { throw new Error("Signature tests must not contact Razorpay"); }),
}));

const rawPayload = '{"event":"order.paid"}';
const webhookSignature = "c2c5dd8016ab4174c775ef6038fbf35207183114b1b93d7517848f88c905c9a3";
const callback = {
  restaurantId: "restaurant", tableId: "table", orderId: "order",
  razorpay_order_id: "order_fixture1", razorpay_payment_id: "pay_fixture1",
  razorpay_signature: "5d7bef9649bfbf9abe8ecb28a4fa4bbeb41305a33812ebb9047d6916ac66e6b8",
};

test("accepts the matching HMAC for a raw webhook body", async () => {
  await expect(handlePaymentWebhook(Buffer.from(rawPayload), webhookSignature)).resolves.toBeUndefined();
});

test.each([
  ["wrong HMAC", rawPayload, "0".repeat(64)],
  ["malformed HMAC", rawPayload, "not a signature"],
  ["modified raw body", rawPayload + "\n", webhookSignature],
])("rejects a webhook with %s", async (_description, body, signature) => {
  await expect(handlePaymentWebhook(Buffer.from(body), signature))
    .rejects.toMatchObject({ status: 400, message: "Invalid webhook signature." });
});

test("verifies the payment callback signature against the saved Razorpay order ID", async () => {
  findPayment.mockResolvedValue({
    providerOrderId: callback.razorpay_order_id, providerPaymentId: callback.razorpay_payment_id, status: "PAID",
  });
  await expect(verifyPayment(callback)).resolves.toEqual({ status: "paid" });
  await expect(verifyPayment({ ...callback, razorpay_payment_id: "pay_modified" }))
    .rejects.toMatchObject({ status: 400, message: "Invalid payment signature." });
});
