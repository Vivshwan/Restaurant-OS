import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { MenuManager } from "@/components/admin/menu-manager";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getInventoryOptions } from "@/services/inventory-admin.service";
import { getAdminMenu, getAdminModifierGroups } from "@/services/menu-admin.service";

export const metadata: Metadata = { title: "Menu" };

export default async function AdminMenuPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Menu" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const [categories, inventory, groups] = await Promise.all([
    getAdminMenu(restaurant.id),
    getInventoryOptions(restaurant.id),
    getAdminModifierGroups(restaurant.id),
  ]);
  return (
    <>
      <AdminPageHeader title="Menu" restaurantName={restaurant.name} />
      <MenuManager categories={categories} inventory={inventory} groups={groups} />
    </>
  );
}
