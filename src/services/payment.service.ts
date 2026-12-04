import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { OrderStatus, PaymentStatus, Prisma, TableStatus } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { getRazorpay, getRazorpayCredentials } from "@/lib/razorpay";
import { paymentWebhookSchema, signatureSchema, webhookEventSchema, type VerifyPaymentInput } from "@/validations/payment";
import type { OrderScope } from "@/validations/order";

const provider = "razorpay";
const currency = "INR";

export class PaymentError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function matchesSignature(body: string | Buffer, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

function toPaise(amount: Prisma.Decimal) {
  return amount.times(100).toNumber();
}

const billFields = {
  subtotal: true, tax: true, total: true,
  items: { select: { quantity: true, unitPrice: true } },
} satisfies Prisma.OrderSelect;

function billAmount(bill: Prisma.OrderGetPayload<{ select: typeof billFields }>) {
  const subtotal = bill.items.reduce((sum, line) => sum.plus(line.unitPrice.times(line.quantity)), new Prisma.Decimal(0));
  const total = subtotal.plus(bill.tax);
  if (!subtotal.equals(bill.subtotal) || !total.equals(bill.total)) {
    throw new PaymentError("The saved bill total does not match its items. Contact restaurant staff.", 409);
  }
  return toPaise(total);
}

async function lockOrderTable(db: Prisma.TransactionClient, orderId: string, scope?: OrderScope) {
  // Order placement also locks this table row before reading or changing its open bill.
  await db.$queryRaw`
    SELECT t.id FROM "Table" AS t
    JOIN "Order" AS o ON o."tableId" = t.id AND o."restaurantId" = t."restaurantId"
    WHERE o.id = ${orderId}
      ${scope ? Prisma.sql`AND o."restaurantId" = ${scope.restaurantId} AND o."tableId" = ${scope.tableId}` : Prisma.empty}
    FOR UPDATE OF t
  `;
}

export async function createPayment(scope: OrderScope) {
  const { orderId, restaurantId, tableId } = scope;
  return prisma.$transaction(async (db) => {
    await lockOrderTable(db, orderId, scope);
    const order = await db.order.findUnique({
      where: { id: orderId, restaurantId, tableId },
      select: {
        status: true, ...billFields,
        payments: {
          where: { OR: [{ status: PaymentStatus.PAID }, { provider }] },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { status: true, amount: true, providerOrderId: true },
        },
      },
    });
    if (!order) throw new PaymentError("Order not found.", 404);
    if (order.status === OrderStatus.CANCELLED) throw new PaymentError("This order was cancelled.", 409);
    if (order.status === OrderStatus.COMPLETED || order.payments.some(({ status }) => status === PaymentStatus.PAID)) {
      throw new PaymentError("This order has already been paid.", 409);
    }

    const amount = billAmount(order);
    if (!Number.isSafeInteger(amount) || amount < 100) {
      throw new PaymentError("Razorpay requires an order total of at least ₹1.", 422);
    }
    const { keyId } = getRazorpayCredentials();

    // Razorpay allows retrying a failed attempt against the same order until one payment is captured.
    const existing = order.payments.find(({ status }) => status === PaymentStatus.PENDING || status === PaymentStatus.FAILED);
    if (existing) {
      if (!existing.amount.equals(order.total)) {
        throw new PaymentError("The bill has changed since checkout started. Contact restaurant staff.", 409);
      }
      return { razorpayOrderId: existing.providerOrderId, amount, currency, keyId };
    }

    const gatewayOrder = await getRazorpay().orders.create({ amount, currency, receipt: orderId });
    await db.payment.create({
      data: { orderId, provider, providerOrderId: gatewayOrder.id, amount: order.total, status: PaymentStatus.PENDING },
    });
    return { razorpayOrderId: gatewayOrder.id, amount, currency, keyId };
  }, { maxWait: 10000, timeout: 20000, isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

function findPayment(providerOrderId: string, scope?: OrderScope) {
  return prisma.payment.findFirst({
    where: { provider, providerOrderId, order: scope ? { id: scope.orderId, restaurantId: scope.restaurantId, tableId: scope.tableId } : undefined },
    select: { id: true, orderId: true, providerOrderId: true, providerPaymentId: true, status: true },
  });
}

async function applyPaymentEvent(
  payment: { id: string; orderId: string },
  gateway: { id: string; amount: number; currency: string },
  captured: boolean,
) {
  await prisma.$transaction(async (db) => {
    await lockOrderTable(db, payment.orderId);
    const current = await db.payment.findUniqueOrThrow({
      where: { id: payment.id },
      select: {
        status: true, amount: true, providerPaymentId: true,
        order: { select: { id: true, status: true, tableId: true, restaurantId: true, ...billFields } },
      },
    });

    if (current.status === PaymentStatus.PAID) {
      if (captured && current.providerPaymentId !== gateway.id) {
        throw new PaymentError("A different payment was already recorded for this bill.", 409);
      }
      return;
    }
    if (current.status === PaymentStatus.REFUNDED) {
      if (captured) throw new PaymentError("This payment was refunded.", 409);
      return;
    }

    if (!captured) {
      if (current.status === PaymentStatus.PENDING) {
        await db.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED, providerPaymentId: gateway.id },
        });
      }
      return;
    }

    const { order } = current;
    if (gateway.currency !== currency || gateway.amount !== toPaise(current.amount) || gateway.amount !== billAmount(order)) {
      throw new PaymentError("The captured amount does not match the bill.", 409);
    }
    if (order.status === OrderStatus.COMPLETED) throw new PaymentError("This order is already completed.", 409);

    await db.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.PAID, providerPaymentId: gateway.id },
    });
    await db.order.update({ where: { id: order.id }, data: { status: OrderStatus.COMPLETED } });

    // A late capture for a cancelled bill can arrive after the table starts a new order.
    await db.table.updateMany({
      where: {
        id: order.tableId, restaurantId: order.restaurantId,
        orders: { none: { status: { in: [OrderStatus.PLACED, OrderStatus.PREPARING, OrderStatus.SERVED] } } },
      },
      data: { status: TableStatus.FREE },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

export async function verifyPayment(input: VerifyPaymentInput) {
  const { keySecret } = getRazorpayCredentials();
  const payment = await findPayment(input.razorpay_order_id, input);
  if (!payment || !matchesSignature(
    `${payment.providerOrderId}|${input.razorpay_payment_id}`, input.razorpay_signature, keySecret,
  )) {
    throw new PaymentError("Invalid payment signature.", 400);
  }
  if (payment.status === PaymentStatus.PAID && payment.providerPaymentId === input.razorpay_payment_id) {
    return { status: "paid" } as const;
  }

  const gateway = await getRazorpay().payments.fetch(input.razorpay_payment_id);
  if (gateway.id !== input.razorpay_payment_id || gateway.order_id !== payment.providerOrderId) {
    throw new PaymentError("This payment does not match the checkout order.", 409);
  }
  if (gateway.status === "created" || gateway.status === "authorized") return { status: "pending" } as const;
  if (gateway.status === "refunded") throw new PaymentError("This payment was refunded.", 409);

  const captured = gateway.status === "captured";
  await applyPaymentEvent(payment, { id: gateway.id, amount: Number(gateway.amount), currency: gateway.currency }, captured);
  return { status: captured ? "paid" : "failed" } as const;
}

export async function handlePaymentWebhook(body: Buffer, header: string | null) {
  const signature = signatureSchema.safeParse(header);
  const { RAZORPAY_WEBHOOK_SECRET: secret } = getEnv();
  if (!signature.success || !matchesSignature(body, signature.data, secret)) {
    throw new PaymentError("Invalid webhook signature.", 400);
  }

  let input: unknown;
  try {
    input = JSON.parse(body.toString("utf8"));
  } catch {
    throw new PaymentError("Invalid webhook payload.", 400);
  }
  const event = webhookEventSchema.safeParse(input);
  if (!event.success) throw new PaymentError("Invalid webhook payload.", 400);
  if (event.data.event !== "payment.captured" && event.data.event !== "payment.failed") return;

  const parsed = paymentWebhookSchema.safeParse(input);
  if (!parsed.success) throw new PaymentError("Invalid payment webhook payload.", 400);
  const gateway = parsed.data.payload.payment.entity;
  if (!gateway.order_id) return;
  const payment = await findPayment(gateway.order_id);
  if (payment) await applyPaymentEvent(payment, gateway, parsed.data.event === "payment.captured");
}
