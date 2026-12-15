import { FileText, Heart, MessageCircle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DrawnCheck } from "@/components/shared/drawn-check";
import { FeedbackForm } from "@/components/customer/feedback-form";
import { GuestTheme } from "@/components/customer/guest-theme";
import { OrderHeader } from "@/components/customer/order-header";
import { OrderLineList } from "@/components/customer/order-line-list";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { brand } from "@/config/brand";
import { features } from "@/config/features";
import { PaymentStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { displayGuestOrderItem, guestOrderItemsQuery, paymentProviderLabel } from "@/lib/guest-order-display";
import { orderAccessWhere } from "@/lib/order-access";
import { getOrderFeedbackPath, getTableMenuPath, getTableOrderPath } from "@/lib/order-tracking";
import { prisma } from "@/lib/prisma";
import { customerReceiptPath } from "@/lib/receipt-links";

function TipsLink({ href }: { href?: string }) {
  if (!features.tips || !href) return null;
  return <Button asChild variant="outline" className="w-full"><a href={href}>Leave a tip</a></Button>;
}

export default async function OrderFeedbackPage({ params, searchParams }: {
  params: Promise<{ restaurantId: string; tableId: string; orderId: string }>;
  searchParams: Promise<{ skip?: string }>;
}) {
  const { restaurantId, tableId, orderId } = await params;
  const order = await prisma.order.findUnique({
    where: { ...orderAccessWhere({ restaurantId, tableId, orderId }, (await auth())?.user),
      payments: { some: { status: PaymentStatus.PAID } } },
    select: {
      restaurant: { select: { name: true } }, table: { select: { number: true } },
      feedback: { select: { rating: true, comment: true } }, items: guestOrderItemsQuery,
      payments: {
        where: { status: PaymentStatus.PAID }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 1,
        select: { amount: true, provider: true, providerPaymentId: true },
      },
    },
  });
  const payment = order?.payments[0];
  if (!order || !payment) redirect(getTableOrderPath(restaurantId, tableId, orderId));

  const { skip } = await searchParams;
  const showThanks = Boolean(order.feedback) || skip === "1";
  const menuPath = getTableMenuPath(restaurantId, tableId);
  const provider = paymentProviderLabel(payment.provider);
  const reference = payment.providerPaymentId && payment.providerPaymentId.length > 6
    ? "••••••" + payment.providerPaymentId.slice(-6) : null;
  const contact = brand.contactPhone ? "tel:" + brand.contactPhone : brand.contactEmail ? "mailto:" + brand.contactEmail : null;

  return (
    <GuestTheme className="min-h-dvh pb-6">
      <OrderHeader name={order.restaurant.name} number={order.table.number} menuPath={menuPath} completed />
      <div className="motion-loaded-content mx-auto grid max-w-120 gap-3 px-4 pt-4">
        <h1 className="motion-payment-banner flex items-center justify-center gap-2 rounded-surface border border-success/40 bg-success-subtle px-3 py-3 text-center text-base font-semibold text-success">
          <DrawnCheck className="size-5 shrink-0" />Payment received · Thank you
        </h1>
        <Card aria-labelledby="payment-title" className="divide-y divide-border px-3">
          <h2 id="payment-title" className="py-3 font-semibold">Payment successful · {provider}</h2>
          <dl className="divide-y divide-border text-sm">
            {reference && <div className="flex flex-wrap justify-between gap-2 py-2"><dt className="text-muted-foreground">Payment reference</dt><dd>{reference}</dd></div>}
            <div className="flex flex-wrap justify-between gap-2 py-2"><dt className="text-muted-foreground">Amount paid</dt><dd className="font-semibold text-success"><Price amount={payment.amount.toNumber()} /></dd></div>
          </dl>
          <div className="pt-2">
            <h3 className="sr-only">Items ordered</h3>
            <OrderLineList items={order.items.map(displayGuestOrderItem)} />
          </div>
          <Button asChild variant="quiet" className="w-full rounded-none">
            <Link href={customerReceiptPath({ restaurantId, tableId, orderId })} prefetch={false}><FileText aria-hidden="true" className="size-4" /> View bill</Link>
          </Button>
        </Card>
        {showThanks ? (
          <Card className="space-y-3 p-4">
            <Heart aria-hidden="true" className="size-5 text-accent-text" />
            <h2 className="motion-fade font-display text-2xl font-semibold text-accent-text">{order.feedback ? "Thank you for your feedback" : "Thank you for dining with us"}</h2>
            {order.feedback && <div className="space-y-2 rounded-control border border-border bg-muted p-3 text-sm">
              <p className="font-semibold">Your rating · {order.feedback.rating} / 5</p>
              {order.feedback.comment && <p className="whitespace-pre-wrap wrap-break-word text-muted-foreground">{order.feedback.comment}</p>}
            </div>}
            <Button asChild variant="secondary" className="w-full"><Link href={menuPath}>Back to menu</Link></Button>
          </Card>
        ) : (
          <Card className="p-3">
            <FeedbackForm scope={{ restaurantId, tableId, orderId }}
              skipPath={getOrderFeedbackPath(restaurantId, tableId, orderId) + "?skip=1"} />
          </Card>
        )}
        {contact && <Button asChild variant="outline" className="w-full">
          <a href={contact}><MessageCircle aria-hidden="true" className="size-4" /> Contact manager</a>
        </Button>}
        <TipsLink />
      </div>
    </GuestTheme>
  );
}
