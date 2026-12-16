"use client";

import { Armchair, CircleCheck, Download, Plus, Printer, QrCode, ReceiptText, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AdminTableCards } from "@/components/admin/admin-rows";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { AdminFeatureSlots, type AdminFeatureContent } from "@/components/admin/admin-feature-slots";
import { KpiTile } from "@/components/admin/kpi-tile";
import { ConfirmAdminAction } from "@/components/admin/confirm-admin-action";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import { useAdminPolling } from "@/hooks/useAdminPolling";
import { formatINR } from "@/lib/utils";
import type { AdminTableActivity } from "@/services/order-admin.service";
import type { TableQrCode } from "@/services/table.service";
import { cashPaymentSchema } from "@/validations/order-admin";
import { MAX_TABLE_NUMBER, tableMutationSchema } from "@/validations/table";

function QrDialog({ code }: { code: TableQrCode }) {
  return (
    <Dialog>
      <DialogTrigger asChild><Button type="button" variant="outline" className="h-11 min-w-0 px-2 text-xs text-accent-text" aria-label={`View QR for table ${code.number}`}><QrCode className="size-4" aria-hidden="true" /> View QR</Button></DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-lg font-semibold">Table {code.number} QR code</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Scan to open this table’s customer menu.</DialogDescription>
        </div>
        <Image unoptimized src={code.png} width={256} height={256} alt={`QR code for Table ${code.number}`} className="mx-auto" />
        <p className="break-all text-center text-sm text-accent-text">{code.url}</p>
        <Button asChild className="justify-self-center"><a href={code.png} download={`table-${code.number}-qr.png`}>Download PNG</a></Button>
      </DialogContent>
    </Dialog>
  );
}

function CounterPayment({ order, tableNumber, showOrderId, refresh }: {
  order: AdminTableActivity["orders"][number];
  tableNumber: number;
  showOrderId: boolean;
  refresh: () => void;
}) {
  const { pending, submit } = useAdminMutation(
    `/api/admin/orders/${encodeURIComponent(order.id)}/counter-payment`, cashPaymentSchema, { onSuccess: refresh },
  );
  const amount = formatINR(Number(order.total));

  return (
    <ConfirmAdminAction label={showOrderId ? `Mark as paid at counter · ${amount} (#${order.id.slice(-6)})` : "Mark as paid at counter"}
      title={`Record counter payment for table ${tableNumber}?`}
      description={`Confirm you received ${amount} in cash. This will complete order ${order.id}.`}
      confirmLabel="Record cash payment" pending={pending} onConfirm={() => submit({ total: order.total })} />
  );
}

export function TableManager({ restaurantName, tables, nextNumber, codes, tableFeatures }: {
  restaurantName: string; tables: AdminTableActivity[]; nextNumber: number; codes: TableQrCode[] | null;
  tableFeatures?: Record<string, Pick<AdminFeatureContent, "tableCapacity" | "editTable">>;
}) {
  const { pending, submit } = useAdminMutation("/api/admin/tables", tableMutationSchema);
  const { data: liveTables, failed, refresh } = useAdminPolling("/api/admin/tables", tables);
  const [open, setOpen] = useState(false);
  const qrByTable = new Map(codes?.map((code) => [code.id, code]));
  const active = liveTables.filter(({ status }) => status !== "FREE");
  const free = liveTables.length - active.length;
  const activePaise = liveTables.reduce((sum, { activeTotal }) => sum + Math.round(Number(activeTotal ?? 0) * 100), 0);
  const occupiedNames = active.map(({ number }) => "Table " + number).join(", ");

  async function addTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await submit({ action: "create", number: Number(form.get("number")) })) {
      setOpen(false);
      refresh();
    }
  }

  const actions = <>
    {!!codes?.length && <Button asChild variant="outline" className="border-control-border text-accent-text">
      <Link href="/admin/tables/print"><Printer aria-hidden="true" className="size-4" /> Print all QR codes</Link>
    </Button>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button type="button" disabled={pending}><Plus aria-hidden="true" className="size-4" /> Add table</Button></DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-lg font-semibold">Add table</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Choose a table number that is not already in use.</DialogDescription>
        </div>
        <form className="space-y-4" onSubmit={addTable}>
          <div className="grid gap-2">
            <Label htmlFor="table-number">Table number</Label>
            <Input id="table-number" name="number" type="number" required min={1} max={MAX_TABLE_NUMBER} step={1} defaultValue={nextNumber} />
          </div>
          <div className="flex justify-end gap-2">
            <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>Cancel</Button></DialogClose>
            <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add table"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  </>;

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Tables" restaurantName={restaurantName} actions={actions} />
      {failed && <div className="flex flex-wrap items-center justify-between gap-2 rounded-surface border border-border bg-danger-subtle p-3 text-sm text-destructive">
        <p role="status">Live updates paused. Retrying automatically.</p>
        <Button type="button" variant="outline" onClick={refresh}>Retry now</Button>
      </div>}
      {!codes && <p role="status" className="rounded-surface border border-border bg-card p-4 text-sm">Set NEXT_PUBLIC_APP_URL to your app’s public URL to generate table QR codes.</p>}
      <section aria-labelledby="tables-overview" className="space-y-3 border-t border-border pt-4">
        <div className="space-y-1">
          <h2 id="tables-overview" className="text-panel">Tables overview</h2>
          <p className="text-sm text-muted-foreground">{liveTables.length} registered · {active.length} active · {free} free</p>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiTile label="Total tables" value={liveTables.length} icon={Armchair} />
          <KpiTile label="Occupied" value={active.length} icon={Armchair} detail={occupiedNames || undefined} />
          <KpiTile label="Tables free" value={free} icon={CircleCheck} />
          <KpiTile label="Active total" value={<Price amount={activePaise / 100} />} icon={ReceiptText} />
        </div>
      </section>
      <AdminTableCards name="Restaurant tables" mutable className="relative grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {liveTables.map((table) => {
            const code = qrByTable.get(table.id);
            const isFree = table.status === "FREE";
            const state = table.awaitingPayment || table.status === "AWAITING_PAYMENT" ? "Payment due" : "Active";
            const status = isFree ? "Free" : state + " (" + table.activeItemCount + (table.activeItemCount === 1 ? " item)" : " items)");
            return (
              <li key={table.id}>
                <Card className="space-y-3 p-4">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold">
                      <QrCode aria-hidden="true" className="size-4 shrink-0 text-accent-text" />
                      <span className="wrap-break-word">Table {String(table.number).padStart(2, "0")}</span>
                    </h2>
                    <StatusBadge tone={isFree ? "neutral" : state === "Payment due" ? "warning" : "success"} label={status} />
                  </header>
                  <dl className="flex min-h-6 flex-wrap items-baseline justify-between gap-2 text-sm">
                    <dt className="text-muted-foreground">Active total</dt>
                    <dd className="font-semibold">{table.activeTotal === null ? "—" : <Price amount={Number(table.activeTotal)} />}</dd>
                  </dl>
                  <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 [&_button]:min-w-0 [&_button]:px-2 [&_button]:text-xs">
                    {code && <>
                      <QrDialog code={code} />
                      <Button asChild variant="outline" className="h-11 min-w-0 px-2 text-xs">
                        <a href={code.png} download={`table-${table.number}-qr.png`} aria-label={`Download QR for table ${table.number}`}>
                          <Download className="size-3.5 shrink-0" aria-hidden="true" /> Download
                        </a>
                      </Button>
                    </>}
                    <AdminFeatureSlots slots={tableFeatures?.[table.id]} />
                    <ConfirmDelete title={`Delete table ${table.number}?`} description="This removes the table and its customer QR link."
                      triggerIcon={<Trash2 aria-hidden="true" className="size-3.5" />} pending={pending} onConfirm={async () => {
                        if (!(await submit({ action: "delete", id: table.id }))) return false;
                        refresh();
                        return true;
                      }} />
                  </div>
                  {table.orders.length > 0 && (
                    <div className="grid gap-2 border-t border-border pt-3 [&_button]:h-auto [&_button]:min-h-11 [&_button]:whitespace-normal [&_button]:px-2 [&_button]:py-2 [&_button]:text-xs">
                      {table.orders.map((order) => (
                        <CounterPayment key={`${order.id}:${order.total}`} order={order} refresh={refresh}
                          tableNumber={table.number} showOrderId={table.orders.length > 1} />
                      ))}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </AdminTableCards>
      {!liveTables.length && <EmptyState title="No tables yet" description="Add a table to create a customer QR code." />}
    </div>
  );
}
