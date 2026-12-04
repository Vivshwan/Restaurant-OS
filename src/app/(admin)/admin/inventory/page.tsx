import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { InventoryManager } from "@/components/admin/inventory-manager";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getAdminInventory } from "@/services/inventory-admin.service";

export const metadata: Metadata = { title: "Inventory" };

export default async function AdminInventoryPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Inventory" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const items = await getAdminInventory(restaurant.id);

  return (
    <>
      <AdminPageHeader title="Inventory" restaurantName={restaurant.name} />
      <InventoryManager initialItems={items} />
    </>
  );
}
