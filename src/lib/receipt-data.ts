import "server-only";
import { receipt } from "@/config/receipt";
import { Prisma } from "@/generated/prisma/client";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { auth } from "@/lib/auth";
import { orderAccessWhere } from "@/lib/order-access";
import { displayOrderItem, orderItemDisplayQuery } from "@/lib/order-item-display";
import { prisma } from "@/lib/prisma";
import { billNumber, formatReceiptDateTime, formatReceiptMoney, maskReceiptPhone, receiptTaxLine } from "@/lib/receipt-format";
import type { ReceiptScope } from "@/lib/receipt-links";

export type ReceiptRow = {
  text: string;
  value?: string;
  kind?: "restaurant" | "title" | "banner" | "detail" | "note" | "total";
};

async function findReceipt(where: Prisma.OrderWhereUniqueInput) {
  // Hold a consistent read across the order, items and payment even if checkout finishes during the request.
  const [order] = await prisma.$transaction([prisma.order.findUnique({
    where,
    select: {
      id: true, createdAt: true, status: true, guestName: true, guestPhone: true,
      subtotal: true, tax: true, total: true,
      restaurant: { select: { name: true, address: true, phone: true, taxPercent: true } },
      table: { select: { number: true } },
      items: orderItemDisplayQuery,
      payments: {
        where: { status: "PAID" },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take: 1,
        select: { id: true, amount: true, provider: true, providerPaymentId: true, updatedAt: true },
      },
    },
  })], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  if (!order) return null;

  const payment = order.payments[0];
  if (payment && !order.total.equals(payment.amount)) {
    throw new Error("The stored bill total does not match the captured payment.");
  }

  const number = billNumber(order.id, order.createdAt);
  const phone = maskReceiptPhone(order.guestPhone);
  const roundOff = order.total.minus(order.subtotal).minus(order.tax);
  const title = receipt.taxInvoice ? "TAX INVOICE" : "BILL";
  const header: ReceiptRow[] = ([
    { text: order.restaurant.name, kind: "restaurant" },
    { text: order.restaurant.address },
    { text: order.restaurant.phone },
    { text: receipt.gstin.trim() && `GSTIN ${receipt.gstin.trim()}` },
    { text: receipt.fssai.trim() && `FSSAI ${receipt.fssai.trim()}` },
    { text: title, kind: "title" },
  ] satisfies ReceiptRow[]).filter(({ text }) => text.trim());
  const metadata: ReceiptRow[] = [
    { text: `Bill number ${number}` },
    { text: formatReceiptDateTime(order.createdAt) },
    { text: `Table ${order.table.number}` },
    { text: `Order ID ${order.id}` },
    { text: `Guest ${order.guestName || "Guest"}${phone ? ` (${phone})` : ""}` },
  ];
  const items = order.items.map((item) => {
    const { name, quantity, note } = displayOrderItem(item);
    const rows: ReceiptRow[] = [
      { text: `${quantity} × ${name}`, value: formatReceiptMoney(item.unitPrice.times(quantity).toNumber()) },
    ];
    if (item.variantName) rows.push({ text: `Size ${item.variantName}`, kind: "detail" });
    // Existing snapshots store option names, including crust and extras, without their group names.
    if (Array.isArray(item.selectedOptions)) {
      for (const option of item.selectedOptions) {
        if (option && typeof option === "object" && "name" in option && typeof option.name === "string" && option.name.trim()) {
          rows.push({ text: option.name, kind: "detail" });
        }
      }
    }
    if (note) rows.push({ text: `Instructions ${note}`, kind: "note" });
    return { id: item.id, rows };
  });
  const totals: ReceiptRow[] = [
    { text: "Subtotal", value: formatReceiptMoney(order.subtotal.toNumber()) },
    receiptTaxLine(order.restaurant.taxPercent.toNumber(), order.tax.toNumber(), receipt.splitTax),
    ...(!roundOff.isZero() ? [{ text: "Round-off", value: formatReceiptMoney(roundOff.toNumber()) }] : []),
    { text: "Grand total", value: formatReceiptMoney(order.total.toNumber()), kind: "total" },
  ];
  const paymentRows: ReceiptRow[] = payment ? [
    { text: `PAID · ${formatReceiptDateTime(payment.updatedAt)}` },
    { text: `Method ${payment.provider === "cash" ? "Cash at counter" : payment.provider === "razorpay" ? "Razorpay" : payment.provider}` },
    { text: `Payment reference ${payment.providerPaymentId ?? payment.id}` },
  ] : [{ text: "UNPAID" }];
  const banners: ReceiptRow[] = [];
  if (order.status === "CANCELLED") banners.push({ text: "CANCELLED", kind: "banner" });
  if (!payment) banners.push({ text: "PROVISIONAL BILL, NOT PAID", kind: "banner" });

  return { number, title, header, metadata, banners, items, totals, paymentRows };
}

export type ReceiptData = NonNullable<Awaited<ReturnType<typeof findReceipt>>>;

export async function getCustomerReceipt(scope: ReceiptScope) {
  return findReceipt(orderAccessWhere(scope, (await auth())?.user));
}

export async function getAdminReceipt(orderId: string) {
  const restaurant = await getAdminRestaurant();
  return restaurant ? findReceipt({ id: orderId, restaurantId: restaurant.id }) : null;
}
