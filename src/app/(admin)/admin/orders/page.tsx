import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import Link from "next/link";
import { LiveOrderBoard } from "@/components/admin/live-order-board";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getActiveAdminOrders } from "@/services/order-admin.service";

export const metadata: Metadata = { title: "Orders" };

export default async function AdminOrdersPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Orders" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const orders = await getActiveAdminOrders(restaurant.id);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminPageHeader title="Orders" restaurantName={restaurant.name} />
        <Button asChild variant="outline"><Link href="/admin/orders/history">Order history</Link></Button>
      </div>
      <LiveOrderBoard initialOrders={orders} />
    </>
  );
}
