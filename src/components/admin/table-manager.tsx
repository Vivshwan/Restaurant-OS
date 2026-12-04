"use client";

import { Download, Printer, QrCode } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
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

const statusStyles = {
  FREE: { label: "Free", tone: "success", edge: "border-t-success" },
  OCCUPIED: { label: "Occupied", tone: "info", edge: "border-t-accent" },
  AWAITING_PAYMENT: { label: "Awaiting payment", tone: "warning", edge: "border-t-warning" },
} as const;

function QrDialog({ code }: { code: TableQrCode }) {
  return (
    <Dialog>
      <DialogTrigger asChild><Button type="button" variant="secondary" className="h-9" aria-label={`View QR for table ${code.number}`}><QrCode className="size-4" aria-hidden="true" /> View QR</Button></DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-lg font-semibold">Table {code.number} QR code</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Scan to open this table’s customer menu.</DialogDescription>
        </div>
        <Image unoptimized src={code.png} width={256} height={256} alt={`QR code for Table ${code.number}`} className="mx-auto" />
        <a href={code.url} className="break-all text-center text-sm text-primary underline">{code.url}</a>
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

export function TableManager({ tables, nextNumber, codes }: { tables: AdminTableActivity[]; nextNumber: number; codes: TableQrCode[] | null }) {
  const { pending, submit } = useAdminMutation("/api/admin/tables", tableMutationSchema);
  const { data: liveTables, failed, refresh } = useAdminPolling("/api/admin/tables", tables);
  const [open, setOpen] = useState(false);
  const qrByTable = new Map(codes?.map((code) => [code.id, code]));

  async function addTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await submit({ action: "create", number: Number(form.get("number")) })) {
      setOpen(false);
      refresh();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <p className="mr-auto text-sm text-muted-foreground">{liveTables.length} {liveTables.length === 1 ? "table" : "tables"}</p>
        {!!codes?.length && <Button asChild variant="secondary" className="h-9"><Link href="/admin/tables/print"><Printer aria-hidden="true" className="size-4" /> Print all QR codes</Link></Button>}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button type="button" disabled={pending} className="h-9">Add table</Button></DialogTrigger>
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
      </div>
      {failed && <p className="text-sm text-destructive" role="status">Live updates paused. Retrying automatically.</p>}
      {!codes && <p role="status" className="rounded-surface border border-border bg-card p-4 text-sm">Set NEXT_PUBLIC_APP_URL to your app’s public URL to generate table QR codes.</p>}
      {liveTables.length ? (
        <ul aria-label="Restaurant tables" className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {liveTables.map((table) => {
                const code = qrByTable.get(table.id);
                const status = statusStyles[table.status];
                return (
                  <li key={table.id}>
                    <Card className={`space-y-3 border-t-2 p-4 ${status.edge}`}>
                      <header className="flex flex-wrap items-start justify-between gap-2">
                        <h2 className="text-xl font-semibold tracking-tight text-primary">Table {table.number}</h2>
                        <StatusBadge tone={status.tone} label={status.label} />
                      </header>
                      <dl className="min-h-8">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <dt className="text-sm text-muted-foreground">Active total</dt>
                          <dd className="text-lg font-semibold">{table.activeTotal === null ? "—" : <Price amount={Number(table.activeTotal)} />}</dd>
                        </div>
                      </dl>
                      {table.orders.length > 0 && <div className="grid gap-2 [&_button]:h-auto [&_button]:min-h-10 [&_button]:whitespace-normal [&_button]:py-2">
                        {table.orders.map((order) => (
                          <CounterPayment key={`${order.id}:${order.total}`} order={order} refresh={refresh}
                            tableNumber={table.number} showOrderId={table.orders.length > 1} />
                        ))}
                      </div>}
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                        {code && <>
                          <QrDialog code={code} />
                          <Button asChild variant="quiet" className="h-9 px-2">
                            <a href={code.png} download={`table-${table.number}-qr.png`} aria-label={`Download PNG for table ${table.number}`} title="Download PNG"><Download className="size-4" aria-hidden="true" /></a>
                          </Button>
                        </>}
                        <ConfirmDelete title={`Delete table ${table.number}?`} description="This removes the table and its customer QR link."
                          pending={pending} onConfirm={async () => {
                            if (!(await submit({ action: "delete", id: table.id }))) return false;
                            refresh();
                            return true;
                          }} />
                      </div>
                    </Card>
                  </li>
                );
              })}
        </ul>
      ) : <EmptyState title="No tables yet" description="Add a table to create a customer QR code." />}
    </div>
  );
}
