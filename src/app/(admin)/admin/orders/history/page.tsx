import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { AdminTable } from "@/components/admin/admin-table";
import Link from "next/link";
import { OrderDetailDrawer } from "@/components/admin/order-detail-drawer";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatAdminOrderDate, orderStatusLabels } from "@/lib/admin-orders";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getAdminOrderDetail, getAdminOrderHistory } from "@/services/order-admin.service";
import { getAdminTables } from "@/services/table.service";
import { orderHistoryFiltersSchema, type OrderHistoryFilters } from "@/validations/order-admin";

export const metadata: Metadata = { title: "Order history" };

const historyPath = "/admin/orders/history";
const selectClass = "h-10 min-w-0 w-full rounded-control border border-control-border bg-card px-3 text-sm";
const orderTones = { PLACED: "info", PREPARING: "warning", SERVED: "success", COMPLETED: "success", CANCELLED: "danger" } as const;

function historyHref(filters: OrderHistoryFilters, page: number, order?: string) {
  const query = new URLSearchParams();
  for (const key of ["from", "to", "status", "table", "q"] as const) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  if (order) query.set("order", order);
  const search = query.toString();
  return search ? `${historyPath}?${search}` : historyPath;
}

export default async function AdminOrderHistoryPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const restaurant = await getAdminRestaurant();
  if (!restaurant) return <><PageHeader title="Order history" /><EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." /></>;
  const filters = orderHistoryFiltersSchema.parse(await searchParams);
  const [history, tables, detail] = await Promise.all([
    getAdminOrderHistory(restaurant.id, filters),
    getAdminTables(restaurant.id),
    filters.order ? getAdminOrderDetail(restaurant.id, filters.order) : null,
  ]);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <AdminPageHeader title="Order history" restaurantName={restaurant.name} />
        <Button asChild variant="outline"><Link href="/admin/orders">Live orders</Link></Button>
      </div>
      <Card className="p-4">
        <form action={historyPath} className="space-y-3 [&_input]:h-10 [&_input]:text-sm">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <div className="grid gap-2">
              <Label htmlFor="history-search">Order ID</Label>
              <Input id="history-search" name="q" type="search" maxLength={128} defaultValue={filters.q} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="history-from">From date</Label>
              <Input id="history-from" name="from" type="date" defaultValue={filters.from} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="history-to">To date</Label>
              <Input id="history-to" name="to" type="date" defaultValue={filters.to} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="history-status">Status</Label>
              <select className={selectClass} id="history-status" name="status" defaultValue={filters.status ?? ""}>
                <option value="">All statuses</option>
                {Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="history-table">Table</Label>
              <select className={selectClass} id="history-table" name="table" defaultValue={filters.table ?? ""}>
                <option value="">All tables</option>
                {tables.map((table) => <option key={table.id} value={table.id}>Table {table.number}</option>)}
              </select>
            </div>
          </div>
          {filters.from && filters.to && filters.from > filters.to && (
            <p className="text-sm text-destructive" role="status">Choose an end date on or after the start date.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Apply filters</Button>
            <Button asChild variant="outline"><Link href={historyPath}>Clear filters</Link></Button>
          </div>
        </form>
      </Card>
      {filters.order && !detail && <p role="status" className="text-sm text-destructive">Order not found in your restaurant.</p>}
      {history.orders.length ? (
        <Card className="overflow-hidden">
          <AdminTable aria-label="Order history">
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead><TableHead>Placed</TableHead><TableHead>Table</TableHead>
                <TableHead>Customer</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.orders.map((order) => (
                <TableRow key={order.id} className="relative hover:bg-muted/70 focus-within:bg-muted/70">
                  <TableCell>
                    <Link id={`history-order-${order.id}`} href={historyHref(filters, history.page, order.id)} scroll={false}
                      aria-label={`View order ${order.id}`}
                      className="whitespace-nowrap font-mono text-xs font-semibold text-primary underline underline-offset-4 after:absolute after:inset-0 after:content-['']">
                      {order.id}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap"><time dateTime={order.createdAt}>{formatAdminOrderDate(order.createdAt)}</time></TableCell>
                  <TableCell>{order.tableNumber}</TableCell>
                  <TableCell>{order.customerName}</TableCell>
                  <TableCell><StatusBadge label={orderStatusLabels[order.status]} tone={orderTones[order.status]} /></TableCell>
                  <TableCell className="text-right"><Price amount={Number(order.total)} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </AdminTable>
        </Card>
      ) : <EmptyState title="No matching orders" description="Try a wider date range or clear your filters." />}
      <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Order history pagination">
        <p className="text-sm text-muted-foreground">
          Page {history.page} of {history.pages} · {history.total} {history.total === 1 ? "order" : "orders"}
        </p>
        <div className="flex gap-2">
          {history.page > 1 && <Button asChild variant="outline"><Link href={historyHref(filters, history.page - 1)}>Previous</Link></Button>}
          {history.page < history.pages && <Button asChild variant="outline"><Link href={historyHref(filters, history.page + 1)}>Next</Link></Button>}
        </div>
      </nav>
      {detail && <OrderDetailDrawer key={detail.id} order={detail} closeHref={historyHref(filters, history.page)} />}
    </>
  );
}
