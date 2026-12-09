import { CircleCheck, Heart } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FeedbackForm } from "@/components/customer/feedback-form";
import { OrderLineList } from "@/components/customer/order-line-list";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PaymentStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { orderAccessWhere } from "@/lib/order-access";
import { displayOrderItem, orderItemDisplayQuery } from "@/lib/order-item-display";
import { getOrderFeedbackPath, getTableMenuPath, getTableOrderPath } from "@/lib/order-tracking";
import { prisma } from "@/lib/prisma";
import { customerReceiptPath } from "@/lib/receipt-links";

export default async function OrderFeedbackPage({ params, searchParams }: {
  params: Promise<{ restaurantId: string; tableId: string; orderId: string }>;
  searchParams: Promise<{ skip?: string }>;
}) {
  const { restaurantId, tableId, orderId } = await params;
  const order = await prisma.order.findUnique({
    where: { ...orderAccessWhere({ restaurantId, tableId, orderId }, (await auth())?.user),
      payments: { some: { status: PaymentStatus.PAID } } },
    select: { total: true, restaurant: { select: { name: true } }, feedback: { select: { id: true } }, items: orderItemDisplayQuery },
  });
  if (!order) redirect(getTableOrderPath(restaurantId, tableId, orderId));

  const { skip } = await searchParams;
  const showThanks = Boolean(order.feedback) || skip === "1";

  return (
    <div className="mx-auto max-w-xl space-y-5 px-5 pt-6 sm:px-8 sm:pt-9">
      <header className="space-y-3 border-t border-primary/60 py-4">
        <p className="wrap-break-word text-sm font-semibold text-primary">{order.restaurant.name}</p>
        <h1 className="font-display text-display text-primary">{showThanks ? "Thank you" : "Payment complete"}</h1>
        <Button asChild variant="outline">
          <Link href={customerReceiptPath({ restaurantId, tableId, orderId })} prefetch={false}>View bill</Link>
        </Button>
      </header>
      {order.items.length > 0 && <Card className="space-y-3 p-4 sm:p-6">
        <h2 className="font-display text-section text-primary">Items ordered</h2>
        <OrderLineList items={order.items.map(displayOrderItem)} />
      </Card>}
      {showThanks ? (
        <Card className="space-y-4 p-4 sm:p-6">
          <Heart aria-hidden="true" className="size-6 text-primary" />
          <p className="max-w-copy text-muted-foreground">
            {order.feedback ? "Thank you for sharing your feedback. We hope to see you again soon." : "Thank you for joining us. We hope to see you again soon."}
          </p>
          <Button asChild variant="secondary"><Link href={getTableMenuPath(restaurantId, tableId)}>Back to menu</Link></Button>
        </Card>
      ) : (
        <>
          <section aria-label="Payment receipt" className="flex flex-wrap items-center justify-between gap-3 rounded-surface bg-success-subtle p-4 sm:p-5">
            <div className="flex items-center gap-3 text-primary">
              <CircleCheck aria-hidden="true" className="size-6 shrink-0" />
              <div>
                <p className="text-meta">Amount paid</p>
                <Price amount={order.total.toNumber()} className="text-panel" />
              </div>
            </div>
            <Button asChild variant="quiet" className="px-2 underline underline-offset-4">
              <a href="#feedback">Leave feedback</a>
            </Button>
          </section>
          <Card className="p-4 sm:p-6">
            <FeedbackForm scope={{ restaurantId, tableId, orderId }}
              skipPath={`${getOrderFeedbackPath(restaurantId, tableId, orderId)}?skip=1`} />
          </Card>
        </>
      )}
    </div>
  );
}
