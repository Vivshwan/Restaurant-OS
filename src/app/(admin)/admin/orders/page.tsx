import type { Metadata } from "next";
import { AdminTable } from "@/components/admin/admin-table";
import { LiveOrderBoard } from "@/components/admin/live-order-board";
import { OrderDetailDrawer } from "@/components/admin/order-detail-drawer";
import { OrderReceiptActions } from "@/components/admin/order-receipt-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card } from "@/components/ui/card";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getActiveAdminOrders, getAdminOrderDetail, getRecentCompletedOrders } from "@/services/order-admin.service";
import { orderHistoryFiltersSchema } from "@/validations/order-admin";

export const metadata: Metadata = { title: "Orders" };

function paymentLabel(provider?: string) {
  if (provider === "cash") return "Paid at counter";
  if (provider === "razorpay") return "Paid online";
  return provider ? "Paid" : "Unpaid";
}

export default async function AdminOrdersPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Orders" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const { order: requestedOrderId } = orderHistoryFiltersSchema.parse(await searchParams);
  const [orders, completed, detail] = await Promise.all([
    getActiveAdminOrders(restaurant.id),
    getRecentCompletedOrders(restaurant.id),
    requestedOrderId ? getAdminOrderDetail(restaurant.id, requestedOrderId) : null,
  ]);

  return (
    <>
      <LiveOrderBoard initialOrders={orders} completed={completed} restaurantName={restaurant.name} />
      <section aria-labelledby="completed-orders" className="space-y-3">
        <h2 id="completed-orders" className="text-panel">Recent completed transactions</h2>
        {completed.length ? (
          <Card className="overflow-hidden">
            <AdminTable stacked aria-labelledby="completed-orders">
              <TableHeader>
                <TableRow>
                  <TableHead>Table</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {completed.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-semibold">Table {String(order.tableNumber).padStart(2, "0")}</TableCell>
                    <TableCell><Price amount={Number(order.payment?.amount ?? order.total)} /></TableCell>
                    <TableCell><StatusBadge label={paymentLabel(order.payment?.provider)} tone={order.payment ? "success" : "warning"} /></TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2 md:justify-end"><OrderReceiptActions orderId={order.id} /></div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </AdminTable>
          </Card>
        ) : <EmptyState title="No completed transactions" />}
      </section>
      {detail && <OrderDetailDrawer key={detail.id} order={detail} closeHref="/admin/orders" triggerId={"live-order-" + detail.id} />}
      {requestedOrderId && !detail && <EmptyState title="Order unavailable" description="The order may no longer be available for this restaurant." />}
    </>
  );
}
