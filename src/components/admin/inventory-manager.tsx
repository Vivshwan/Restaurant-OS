"use client";

import { CircleAlert, Package, Plus, TriangleAlert } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { AdminTable } from "@/components/admin/admin-table";
import { InventoryMovements } from "@/components/admin/inventory-movements";
import { FormError } from "@/components/admin/form-error";
import { KpiTile } from "@/components/admin/kpi-tile";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminMutation, type AdminMutationSubmit } from "@/hooks/useAdminMutation";
import { useAdminPolling } from "@/hooks/useAdminPolling";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import { inventoryMutationSchema } from "@/validations/inventory";

const inventoryPath = "/api/admin/inventory";
const statusStyles = {
  OK: { label: "OK", tone: "success" },
  LOW: { label: "Low", tone: "warning" },
  OUT: { label: "Out", tone: "danger" },
} as const;

type EditorProps = { pending: boolean; submit: AdminMutationSubmit };

function FormButtons({ pending, label }: { pending: boolean; label: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
      <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>Cancel</Button></DialogClose>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : label}</Button>
    </div>
  );
}

function InventoryItemEditor({ item, pending, submit }: EditorProps & { item?: AdminInventoryItem }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const details = { name: form.get("name"), unit: form.get("unit"), lowStockThreshold: form.get("threshold") };
    if (await submit(item
      ? { action: "update", id: item.id, item: details }
      : { action: "create", item: { ...details, quantity: form.get("quantity") } }, setError)) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (value) setError(null); setOpen(value); }}>
      <DialogTrigger asChild>
        <Button type="button" disabled={pending} variant={item ? "outline" : "default"} className={item ? "h-9" : undefined}
          aria-label={item ? `Edit ingredient ${item.name}` : undefined}>
          {!item && <Plus className="size-4" aria-hidden="true" />}{item ? "Edit" : "Add ingredient"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-8">
          <DialogTitle className="text-lg font-semibold">{item ? "Edit ingredient" : "Add ingredient"}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Stock is flagged when it reaches its low-stock threshold.</DialogDescription>
        </div>
        <form className="space-y-4" onSubmit={save}>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input id={`${id}-name`} name="name" required maxLength={120} defaultValue={item?.name} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-unit`}>Unit</Label>
            <Input id={`${id}-unit`} name="unit" required maxLength={32} defaultValue={item?.unit} placeholder="kg, L, or each" />
          </div>
          {!item && <div className="grid gap-2">
            <Label htmlFor={`${id}-quantity`}>Opening quantity</Label>
            <Input id={`${id}-quantity`} name="quantity" inputMode="decimal" required defaultValue="0" />
          </div>}
          <div className="grid gap-2">
            <Label htmlFor={`${id}-threshold`}>Low-stock threshold</Label>
            <Input id={`${id}-threshold`} name="threshold" inputMode="decimal" required defaultValue={item?.lowStockThreshold ?? "0"} />
          </div>
          <FormError message={error} />
          <FormButtons pending={pending} label="Save ingredient" />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StockChangeDialog({ item, action, pending, submit }: EditorProps & {
  item: AdminInventoryItem;
  action: "restock" | "adjust";
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const restock = action === "restock";
  const label = restock ? "Restock" : "Adjust";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const payload = { id: item.id, quantity: form.get("quantity") };
    if (await submit(restock
      ? { action: "restock", ...payload }
      : { action: "adjust", ...payload, reason: form.get("reason") }, setError)) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (value) setError(null); setOpen(value); }}>
      <DialogTrigger asChild><Button type="button" variant="outline" className="h-9" disabled={pending}
        aria-label={`${label} ${item.name}`}>{label}</Button></DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-8">
          <DialogTitle className="break-words text-lg font-semibold">{label} {item.name}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Current stock is {item.quantity} {item.unit}.</DialogDescription>
        </div>
        <form className="space-y-4" onSubmit={save}>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-quantity`}>{restock ? "Quantity to add" : "Quantity change"} ({item.unit})</Label>
            <Input id={`${id}-quantity`} name="quantity" inputMode={restock ? "decimal" : undefined} required
              placeholder={restock ? undefined : "Use − for a decrease, e.g. -0.500"} />
          </div>
          {!restock && <div className="grid gap-2">
            <Label htmlFor={`${id}-reason`}>Reason</Label>
            <textarea id={`${id}-reason`} name="reason" required maxLength={500} rows={3}
              className="w-full rounded-control border border-control-border bg-card px-3 py-2 text-sm" />
          </div>}
          <FormError message={error} />
          <FormButtons pending={pending} label={restock ? "Add stock" : "Save adjustment"} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InventoryManager({ initialItems }: { initialItems: AdminInventoryItem[] }) {
  const { data: items, failed, refresh } = useAdminPolling(inventoryPath, initialItems);
  const editor = useAdminMutation(inventoryPath, inventoryMutationSchema, { onSuccess: refresh });
  const out = items.filter(({ status }) => status === "OUT").length;
  const low = items.filter(({ status }) => status === "LOW").length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <KpiTile label="Ingredients" value={items.length} icon={Package} />
        <KpiTile label="Low stock" value={low} icon={TriangleAlert} featured={low > 0} />
        <KpiTile label="Out of stock" value={out} icon={CircleAlert} />
      </div>
      <Card className="min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
          <h2 className="text-panel">Ingredient stock</h2>
          <InventoryItemEditor {...editor} />
          {failed && <p className="w-full text-sm text-destructive" role="status">Could not refresh inventory. Retrying automatically.</p>}
        </div>
        {items.length ? (
            <AdminTable aria-label="Ingredient stock" stacked>
              <TableHeader><TableRow>
                <TableHead>Ingredient</TableHead><TableHead>Current quantity</TableHead>
                <TableHead>Low-stock threshold</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {items.map((item) => <TableRow key={item.id}>
                  <TableCell className="min-w-32 wrap-break-word font-semibold">{item.name}</TableCell>
                  <TableCell className="tabular-nums"><span className="text-muted-foreground md:hidden">In stock </span>{item.quantity} {item.unit}</TableCell>
                  <TableCell className="tabular-nums"><span className="text-muted-foreground md:hidden">Threshold </span>{item.lowStockThreshold}</TableCell>
                  <TableCell><StatusBadge {...statusStyles[item.status]} /></TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2 md:justify-end">
                      <StockChangeDialog item={item} action="restock" {...editor} />
                      <StockChangeDialog item={item} action="adjust" {...editor} />
                      <InventoryMovements item={item} />
                      <InventoryItemEditor item={item} {...editor} />
                      <ConfirmDelete title={`Delete ingredient ${item.name}?`} description="This removes the ingredient and its stock movement history."
                        pending={editor.pending} onConfirm={() => editor.submit({ action: "delete", id: item.id })} />
                    </div>
                  </TableCell>
                </TableRow>)}
              </TableBody>
            </AdminTable>
        ) : <div className="p-4"><EmptyState title="No ingredients yet" description="Add an ingredient to track its stock and use it in recipes." /></div>}
      </Card>
    </div>
  );
}
