"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatAdminOrderDate, orderStatusLabels } from "@/lib/admin-orders";
import { adminReceiptPath } from "@/lib/receipt-links";
import type { AdminOrderDetail } from "@/services/order-admin.service";

const providerNames: Record<string, string> = { cash: "Cash", razorpay: "Razorpay" };

export function OrderDetailDrawer({ order, closeHref, triggerId = `history-order-${order.id}` }: {
  order: AdminOrderDetail; closeHref: string; triggerId?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (!nextOpen) router.replace(closeHref, { scroll: false });
    }}>
      <SheetContent className="max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById(triggerId)?.focus();
        }}>
        <SheetHeader>
          <SheetTitle>Order details</SheetTitle>
          <SheetDescription>
            Table {order.tableNumber} · {order.customerName} · {orderStatusLabels[order.status]}
          </SheetDescription>
          <p className="break-all font-mono text-xs text-muted-foreground">{order.id}</p>
          <p className="text-sm text-muted-foreground">{formatAdminOrderDate(order.createdAt)}</p>
          {order.maskedPhone && <p className="text-sm text-muted-foreground">{order.maskedPhone}</p>}
        </SheetHeader>
        <div className="space-y-4 px-5 pb-5">
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href={adminReceiptPath(order.id)} prefetch={false}>Print receipt</Link></Button>
            <Button asChild variant="outline"><a href={`${adminReceiptPath(order.id)}/pdf`}>Download PDF</a></Button>
          </div>
          <section className="space-y-3 border-t border-border pt-4" aria-labelledby="history-items">
            <h3 id="history-items" className="font-semibold">Items</h3>
            <ul className="space-y-3 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <p>{item.quantity} × {item.name}</p>
                    {item.choices && <p className="font-semibold text-accent-text">{item.choices}</p>}
                    {item.note && <p className="whitespace-pre-wrap text-muted-foreground">{item.note}</p>}
                  </div>
                  <Price className="shrink-0" amount={item.quantity * Number(item.unitPrice)} />
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t border-border pt-3 text-sm tabular-nums">
              <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd><Price amount={Number(order.subtotal)} /></dd></div>
              <div className="flex justify-between gap-3"><dt>Tax</dt><dd><Price amount={Number(order.tax)} /></dd></div>
              <div className="flex justify-between gap-3 font-semibold"><dt>Total</dt><dd><Price amount={Number(order.total)} /></dd></div>
            </dl>
          </section>
          <section className="space-y-3 border-t border-border pt-4" aria-labelledby="history-payments">
            <h3 id="history-payments" className="font-semibold">Payments</h3>
            {order.payments.length ? (
              <ul className="space-y-3 text-sm">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="space-y-1 rounded-control bg-muted p-3">
                    <div className="flex justify-between gap-3 font-medium">
                      <p className="break-words">{providerNames[payment.provider] ?? payment.provider} · <span className="capitalize">{payment.status.toLowerCase()}</span></p>
                      <Price className="shrink-0" amount={Number(payment.amount)} />
                    </div>
                    <p className="text-muted-foreground">{formatAdminOrderDate(payment.updatedAt)}</p>
                    {payment.providerPaymentId && <p className="break-all font-mono text-xs text-muted-foreground">{payment.providerPaymentId}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No payment recorded.</p>}
          </section>
          {order.feedback && (
            <section className="space-y-2 border-t border-border pt-4" aria-labelledby="history-feedback">
              <h3 id="history-feedback" className="font-semibold">Feedback</h3>
              <p className="text-sm font-medium">{order.feedback.rating} / 5</p>
              {order.feedback.comment && <p className="whitespace-pre-wrap break-words text-sm">{order.feedback.comment}</p>}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
