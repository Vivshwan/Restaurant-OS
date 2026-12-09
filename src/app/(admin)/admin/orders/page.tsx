import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import Link from "next/link";
import { LiveOrderBoard } from "@/components/admin/live-order-board";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatAdminOrderDate } from "@/lib/admin-orders";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { adminReceiptPath } from "@/lib/receipt-links";
import { getActiveAdminOrders, getAdminOrderHistory } from "@/services/order-admin.service";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrdersPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Orders" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const [orders, completed] = await Promise.all([
    getActiveAdminOrders(restaurant.id),
    getAdminOrderHistory(restaurant.id, { status: "COMPLETED", page: 1 }),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminPageHeader title="Orders" restaurantName={restaurant.name} />
        <Button asChild variant="outline"><Link href="/admin/orders/history">Order history</Link></Button>
      </div>
      <LiveOrderBoard initialOrders={orders} />
      <section aria-labelledby="completed-orders" className="space-y-3">
        <h2 id="completed-orders" className="text-panel">Recent completed orders</h2>
        {completed.orders.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {completed.orders.slice(0, 6).map((order) => (
              <Card key={order.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-semibold">Table {order.tableNumber}</h3>
                  <Price amount={Number(order.total)} />
                </div>
                <p className="wrap-break-word text-sm text-muted-foreground">{order.customerName}</p>
                <time className="text-meta text-muted-foreground" dateTime={order.createdAt}>
                  {formatAdminOrderDate(order.createdAt)}
                </time>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline"><Link href={adminReceiptPath(order.id)} prefetch={false}>Print receipt</Link></Button>
                  <Button asChild variant="outline"><a href={`${adminReceiptPath(order.id)}/pdf`}>Download PDF</a></Button>
                </div>
              </Card>
            ))}
          </div>
        ) : <EmptyState title="No completed orders" />}
      </section>
    </>
  );
}
