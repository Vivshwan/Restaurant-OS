import { Bell, FileText, Heart, Plus } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BillTotals } from "@/components/customer/bill-totals";
import { CheckoutSteps } from "@/components/customer/checkout-steps";
import { GuestTheme } from "@/components/customer/guest-theme";
import { OrderHeader } from "@/components/customer/order-header";
import { OrderCelebration } from "@/components/customer/order-celebration";
import { DrawnCheck } from "@/components/shared/drawn-check";
import { OrderProgress } from "@/components/customer/order-progress";
import { OrderLineList } from "@/components/customer/order-line-list";
import { PaymentCheckout } from "@/components/customer/payment-checkout";
import { tableLabel } from "@/components/customer/table-chip";
import { VerifiedPhone } from "@/components/customer/verified-phone";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { features } from "@/config/features";
import { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { getCheckoutProfile } from "@/lib/customer-session";
import { displayGuestOrderItem, guestOrderItemsQuery } from "@/lib/guest-order-display";
import { orderAccessWhere } from "@/lib/order-access";
import { getOrderFeedbackPath, getTableMenuPath, isTerminalOrderStatus } from "@/lib/order-tracking";
import { prisma } from "@/lib/prisma";
import { customerReceiptPath } from "@/lib/receipt-links";

function CallWaiter({ href }: { href?: string }) {
  if (!features.callWaiter || !href) return null;
  return <Button asChild variant="outline" className="w-full"><a href={href}><Bell aria-hidden="true" className="size-4" /> Call waiter</a></Button>;
}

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
      items: guestOrderItemsQuery,
    },
  });
  if (!order) notFound();
  const feedbackPath = getOrderFeedbackPath(restaurantId, tableId, order.id);
  if (order.payments.some(({ status }) => status === PaymentStatus.PAID)) redirect(feedbackPath);
  const canPay = !isTerminalOrderStatus(order.status);
  const profile = await getCheckoutProfile(session);

  const menuPath = getTableMenuPath(restaurantId, tableId);
  const cancelled = order.status === OrderStatus.CANCELLED;

  return (
    <GuestTheme className="min-h-dvh pb-6">
      <OrderHeader name={order.restaurant.name} number={order.table.number} menuPath={menuPath} />
      <CheckoutSteps current={3} />
      <div className="motion-loaded-content mx-auto grid max-w-120 gap-3 px-4 pt-4">
        <Card className="guest-order-hero relative isolate grid justify-items-center gap-3 overflow-hidden px-4 py-5 text-center">
          {!cancelled && <>
            <svg aria-hidden="true" viewBox="0 0 360 140" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 -z-10 size-full text-decorative-gold/65">
              <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.75">
                <path d="M16 12l5 9m14 13 8-3m23 19 7 6m-57 40 11-3m31 28 8-7m27-100 4 6m-35 5c-7 8 10 11 7 18m234-40 6 9m-39 23 9-2m50 34 10 3m-73 36 6-8m46-7 6 9m-47-35c16-6 20 7 12 14m-237-10 3 13m-11-8 14 1m254-33v23m-11-11h22m-19-8 16 16m0-16-16 16" />
                <circle cx="107" cy="102" r="2" /><circle cx="249" cy="19" r="2" /><circle cx="22" cy="126" r="2" /><circle cx="341" cy="116" r="2" />
              </g>
            </svg>
            <div className="motion-seal grid size-24 content-center justify-items-center gap-1 rounded-full border-2 border-primary bg-warning-subtle text-accent-text shadow-[0_0_18px_var(--glow)]">
              <DrawnCheck className="size-6" />
              <span className="max-w-19 text-xs leading-tight font-semibold uppercase">Order confirmed</span>
            </div>
            <OrderCelebration orderId={order.id} />
          </>}
          <h1 className="motion-confirmation-title font-display text-4xl leading-none font-semibold text-accent-text">{cancelled ? "Order cancelled" : "Thank you"}</h1>
        </Card>
        <OrderProgress key={order.id} orderId={order.id} restaurantId={restaurantId} tableId={tableId}
          initial={{ status: order.status, updatedAt: order.updatedAt.toISOString() }}
        />
        <Card aria-labelledby="bill-title" className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="bill-title" className="font-semibold">Order summary</h2>
            <p className="text-xs text-muted-foreground">#{order.id.slice(-6).toUpperCase()} · {tableLabel(order.table.number)}</p>
          </div>
          <OrderLineList items={order.items.map(displayGuestOrderItem)} />
          <div className="border-t border-border pt-3">
            <BillTotals subtotal={order.subtotal.toNumber()} tax={order.tax.toNumber()} total={order.total.toNumber()} />
          </div>
          <StatusBadge label="Unpaid" tone="warning" />
        </Card>
        <div className="grid gap-2">
          {canPay && (
            <PaymentCheckout key={order.id} scope={{ restaurantId, tableId, orderId: order.id }}
              restaurantName={order.restaurant.name} feedbackPath={feedbackPath} />
          )}
          <Button asChild variant="outline" className="w-full">
            <Link href={customerReceiptPath({ restaurantId, tableId, orderId })} prefetch={false}><FileText aria-hidden="true" className="size-4" /> View bill</Link>
          </Button>
          <CallWaiter />
          {canPay && order.payments.length > 0 && (
            <p className="text-sm text-muted-foreground">You can place another order after paying this bill.</p>
          )}
          {(order.payments.length === 0 || !canPay) && (
            <Button asChild variant="secondary" className="w-full">
              <Link href={menuPath}>{canPay && <Plus aria-hidden="true" className="size-4" />}{canPay ? "Add more items" : "Back to menu"}</Link>
            </Button>
          )}
        </div>
        <p className="flex items-center gap-2 rounded-surface border border-border bg-warning-subtle p-3 text-sm">
          <Heart aria-hidden="true" className="size-4 shrink-0 text-accent-text" />Thank you for dining with us at {order.restaurant.name}.
        </p>
        {profile.signedIn && <VerifiedPhone maskedPhone={profile.maskedPhone} returnTo={menuPath} />}
      </div>
    </GuestTheme>
  );
}
