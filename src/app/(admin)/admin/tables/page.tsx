import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { TableManager } from "@/components/admin/table-manager";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getAdminTableActivity } from "@/services/order-admin.service";
import { getNextTableNumber, getTableQrCodes } from "@/services/table.service";

export const metadata: Metadata = { title: "Tables" };
export const dynamic = "force-dynamic";

export default async function AdminTablesPage() {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Tables" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;

  const tables = await getAdminTableActivity(restaurant.id);
  const codes = await getTableQrCodes(restaurant.id, tables);

  return (
    <>
      <AdminPageHeader title="Tables" restaurantName={restaurant.name} />
      <TableManager tables={tables} nextNumber={getNextTableNumber(tables)} codes={codes} />
    </>
  );
}
