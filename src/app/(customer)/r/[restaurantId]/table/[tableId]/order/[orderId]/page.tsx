import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BillTotals } from "@/components/customer/bill-totals";
import { OrderProgress } from "@/components/customer/order-progress";
import { OrderLineList } from "@/components/customer/order-line-list";
import { PaymentCheckout } from "@/components/customer/payment-checkout";
import { VerifiedPhone } from "@/components/customer/verified-phone";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PaymentStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { getCheckoutProfile } from "@/lib/customer-session";
import { orderAccessWhere } from "@/lib/order-access";
import { displayOrderItem, orderItemDisplayQuery } from "@/lib/order-item-display";
import { getOrderFeedbackPath, getTableMenuPath, isTerminalOrderStatus } from "@/lib/order-tracking";
import { prisma } from "@/lib/prisma";
import { customerReceiptPath } from "@/lib/receipt-links";

export default async function OrderPage({ params }: {
  params: Promise<{ restaurantId: string; tableId: string; orderId: string }>;
}) {
  const { restaurantId, tableId, orderId } = await params;
  const session = await auth();
  const order = await prisma.order.findUnique({
    where: orderAccessWhere({ restaurantId, tableId, orderId }, session?.user),
    select: {
      id: true, status: true, updatedAt: true, subtotal: true, tax: true, total: true,
      restaurant: { select: { name: true } },
      table: { select: { number: true } },
      payments: {
        where: { OR: [{ provider: "razorpay" }, { status: PaymentStatus.PAID }] },
        select: { status: true },
      },
      items: orderItemDisplayQuery,
    },
  });
  if (!order) notFound();
  const feedbackPath = getOrderFeedbackPath(restaurantId, tableId, order.id);
  if (order.payments.some(({ status }) => status === PaymentStatus.PAID)) redirect(feedbackPath);
  const canPay = !isTerminalOrderStatus(order.status);
  const profile = await getCheckoutProfile(session);

  return (
    <div className="mx-auto max-w-5xl px-5 pt-6 sm:px-8 sm:pt-9">
      <header className="space-y-1 border-t border-primary/60 py-4 sm:py-5">
        <p className="break-words text-sm font-semibold text-primary">{order.restaurant.name} · Table {order.table.number}</p>
        <h1 className="font-display text-display text-primary">Your order</h1>
        <p className="break-all text-meta text-muted-foreground">Order reference {order.id}</p>
        {profile.signedIn && <VerifiedPhone maskedPhone={profile.maskedPhone} returnTo={getTableMenuPath(restaurantId, tableId)} />}
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <OrderProgress key={order.id} orderId={order.id} restaurantId={restaurantId} tableId={tableId}
          initial={{ status: order.status, updatedAt: order.updatedAt.toISOString() }}
        />
        <Card aria-labelledby="bill-title" className="space-y-4 p-4 sm:p-6">
          <h2 id="bill-title" className="font-display text-section text-primary">Bill summary</h2>
          <OrderLineList items={order.items.map(displayOrderItem)} />
          <div className="border-t border-border pt-3">
            <BillTotals subtotal={order.subtotal.toNumber()} tax={order.tax.toNumber()} total={order.total.toNumber()} />
          </div>
          <div className="space-y-3">
            <Button asChild variant="outline" className="w-full">
              <Link href={customerReceiptPath({ restaurantId, tableId, orderId })} prefetch={false}>View bill</Link>
            </Button>
            {canPay && (
              <PaymentCheckout key={order.id} scope={{ restaurantId, tableId, orderId: order.id }}
                restaurantName={order.restaurant.name} feedbackPath={feedbackPath} />
            )}
            {canPay && order.payments.length > 0 && (
              <p className="text-sm text-muted-foreground">You can place another order after paying this bill.</p>
            )}
            {(order.payments.length === 0 || !canPay) && (
              <Button asChild variant="secondary" className="w-full">
                <Link href={getTableMenuPath(restaurantId, tableId)}>{canPay ? "Add more items" : "Back to menu"}</Link>
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
