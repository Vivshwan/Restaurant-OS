"use client";

import { Banknote, CircleAlert, Package, Plus, Search, TriangleAlert, Utensils } from "lucide-react";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { FormError } from "@/components/admin/form-error";
import { useAdminFirstView } from "@/components/admin/admin-chart-motion";
import { KpiTile } from "@/components/admin/kpi-tile";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import { cn } from "@/lib/utils";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import type { InventoryReport } from "@/services/inventory/reporting";
import { inventoryMutationSchema, inventoryOperationSchema } from "@/validations/inventory";
import { baseUnit, categories, control, costScale, costUnit, Field, InventoryTable, money, parseQuantity, paths,
  quantityInput, showCost, showDate, showQuantity, unitsMessage } from "./shared";
import { WastageFields, wastageInput } from "./transactions";

const stockStyles = {
  OK: { label: "OK", tone: "success" },
  LOW: { label: "Low", tone: "warning" },
  OUT: { label: "Out", tone: "danger" },
} as const;
const filters = [["all", "All"], ["OK", "OK"], ["LOW", "Low"], ["OUT", "Out"], ["count", "Needs count"],
  ["attention", "Low or out"], ["archived", "Archived"]] as const;
type Action = "edit" | "adjust" | "waste" | "archive" | "restore" | "delete";
type DialogState = { kind: "create" } | { kind: Action; item: AdminInventoryItem };

const titles = { create: "Add ingredient", edit: "Edit ingredient", adjust: "Adjust stock", waste: "Record wastage",
  archive: "Archive ingredient", restore: "Restore ingredient", delete: "Delete ingredient" };

function StockDialog({ dialog, close, refresh, opener }: {
  dialog: DialogState; close: () => void; refresh: () => void; opener: RefObject<HTMLElement | null>;
}) {
  const item = "item" in dialog ? dialog.item : undefined;
  const kind = dialog.kind;
  const [unit, setUnit] = useState(baseUnit(item?.unit ?? "") ?? "g");
  const [error, setError] = useState("");
  const stock = useAdminMutation(paths.stock, inventoryMutationSchema, { onSuccess: refresh });
  const operations = useAdminMutation(paths.operations, inventoryOperationSchema, { onSuccess: refresh, sendOriginal: true });
  const pending = stock.pending || operations.pending;
  const editing = kind === "edit" || kind === "create";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    try {
      if (editing) {
        const cost = text("unitCost");
        if (!/^\d+(?:\.\d{1,6})?$/.test(cost)) throw new Error("Enter a non-negative unit cost with up to six decimal places.");
        const unitCost = (Number(cost) / costScale(unit)).toFixed(6);
        const details = { name: text("name"), unit, category: text("category"), unitCost,
          lowStockThreshold: String(parseQuantity(text("reorderLevel"), unit)),
          reorderQuantity: text("reorderQuantity") ? String(parseQuantity(text("reorderQuantity"), unit)) : null,
          supplierName: text("supplier") || null };
        if (await stock.submit(item ? { action: "update", id: item.id, item: details } :
          { action: "create", item: { ...details, quantity: String(parseQuantity(text("opening"), unit)) } }, setError)) close();
      } else if (item && (kind === "adjust" || kind === "waste")) {
        const input = kind === "adjust" ? { action: "adjustment", id: item.id,
          quantity: quantityInput(text("quantity"), unit), reason: text("reason") } : wastageInput(form, item);
        if (await operations.submit(input, setError)) close();
      } else if (item && await stock.submit({ action: kind, id: item.id }, setError)) close();
    } catch (cause) {
      setError(unitsMessage(cause));
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !pending) close(); }}>
    <DialogContent onCloseAutoFocus={(event) => {
      event.preventDefault();
      requestAnimationFrame(() => { if (opener.current?.isConnected) opener.current.focus(); });
    }}>
      <div className="space-y-1 pr-8">
        <DialogTitle className="text-panel">{titles[kind]}{item && !editing ? ` · ${item.name}` : ""}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {kind === "archive" ? "This hides the ingredient from pickers and keeps its stock and history."
            : kind === "delete" ? "This permanently removes the ingredient and any opening stock entries."
            : kind === "restore" ? "This returns the ingredient to stock and recipe pickers."
            : editing ? "Enter quantities in the base unit or include a unit, such as 2 kg."
            : `On hand: ${showQuantity(item?.quantity ?? null, item?.unit ?? unit)}.`}
        </DialogDescription>
      </div>
      <form className="space-y-4" onSubmit={save}>
        {editing && <>
          <Field label="Ingredient name"><Input name="name" maxLength={120} defaultValue={item?.name} required /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Base unit"><select className={control} value={unit} disabled={!!item}
              onChange={(event) => setUnit(baseUnit(event.target.value) ?? "g")}>
              <option value="g">Grams (g)</option><option value="ml">Millilitres (ml)</option><option value="pcs">Pieces (pcs)</option>
            </select></Field>
            <Field label="Category"><select name="category" className={control} defaultValue={item?.category ?? "Produce"}>
              {[...new Set([...categories, item?.category ?? "Produce"])].map((category) => <option key={category}>{category}</option>)}
            </select></Field>
            <Field label={`Reorder level (${unit})`}><Input name="reorderLevel" defaultValue={item?.lowStockThreshold ?? "0"} required /></Field>
            <Field label={`Reorder quantity (${unit})`}><Input name="reorderQuantity" defaultValue={item?.reorderQuantity ?? ""} /></Field>
            <Field label="Supplier"><Input name="supplier" defaultValue={item?.supplierName ?? ""} maxLength={120} /></Field>
            <Field label={`Unit cost (₹ / ${costUnit(unit)})`}><Input name="unitCost" inputMode="decimal"
              defaultValue={item ? String(Number(item.unitCost) * costScale(unit)) : "0"} required /></Field>
          </div>
          {!item && <Field label={`Opening stock (${unit})`}><Input name="opening" defaultValue="0" required /></Field>}
        </>}
        {kind === "adjust" && <>
          <Field label="Signed quantity change"><Input name="quantity" placeholder={`-100 ${unit}`} required /></Field>
          <Field label="Reason"><textarea name="reason" className={control} rows={3} maxLength={500} required /></Field>
        </>}
        {kind === "waste" && item && <WastageFields unit={item.unit} />}
        <FormError message={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>Cancel</Button></DialogClose>
          <Button disabled={pending} variant={kind === "delete" ? "destructive" : "primary"}>
            {pending ? "Saving…" : editing ? "Save ingredient" : titles[kind]}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}

function StockStatus({ item }: { item: AdminInventoryItem }) {
  const first = useAdminFirstView(`stock-status-${item.id}-${item.status}`);
  return <StatusBadge {...stockStyles[item.status]}
    className={first && item.status !== "OK" ? "admin-stock-attention" : undefined} />;
}

function StockQuantity({ item }: { item: AdminInventoryItem }) {
  const quantity = Number(item.quantity);
  const threshold = Number(item.lowStockThreshold);
  const fill = Math.max(0, Math.min(1, threshold > 0 ? quantity / (2 * threshold) : Number(quantity > 0)));
  return <div className="space-y-1">
    <span>{showQuantity(item.quantity, item.unit)}</span>
    {item.isActive && <div aria-hidden="true" className="h-1 w-14 overflow-hidden rounded-full bg-control-border">
      <div className={cn("admin-stock-fill h-full w-full origin-left rounded-full",
        item.status === "OK" ? "bg-success" : "bg-warning")} style={{ transform: `scaleX(${fill})` }} />
    </div>}
  </div>;
}

export function StockTab({ items, report, status: initialStatus, refresh, navigate }: {
  items: AdminInventoryItem[]; report: InventoryReport; status: string;
  refresh: () => void; navigate: (tab: string, params?: Record<string, string>) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [dialog, setDialog] = useState<DialogState>();
  const opener = useRef<HTMLElement>(null);
  const status = filters.some(([key]) => key === initialStatus) ? initialStatus : "all";
  const active = items.filter(({ isActive }) => isActive);
  const low = active.filter((item) => item.status === "LOW").length;
  const out = active.filter((item) => item.status === "OUT").length;
  const usage = new Map(report.usage.map((entry) => [entry.id, entry]));
  const shown = items.filter((item) => {
    if (status === "archived" ? item.isActive : !item.isActive) return false;
    if (category && item.category !== category) return false;
    if (!item.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    if (status === "count") return item.needsStockCount;
    if (status === "attention") return item.status !== "OK";
    return status === "all" || status === "archived" || item.status === status;
  });
  const value = (item: AdminInventoryItem) => Number(item.quantity) * Number(item.unitCost);
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5">
      <KpiTile label="Active ingredients" value={active.length} icon={Package} />
      <KpiTile label="Low stock" value={low} icon={TriangleAlert} featured={low > 0} />
      <KpiTile label="Out of stock" value={out} icon={CircleAlert} />
      <KpiTile label="Total stock value" value={money.format(items.reduce((total, item) => total + value(item), 0))} icon={Banknote} />
      <KpiTile label="Dishes out of stock" value={report.unavailableDishes} icon={Utensils} />
    </div>
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-panel">Ingredient stock</h2>
        <Button onClick={(event) => { opener.current = event.currentTarget; setDialog({ kind: "create" }); }}>
          <Plus className="size-4" aria-hidden="true" />Add ingredient
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,14rem)]">
        <Field label="Search ingredients"><div className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
          <Input type="search" value={query} className="pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Ingredient name" />
        </div></Field>
        <Field label="Stock status"><select className={control} value={status}
          onChange={(event) => navigate("stock", { status: event.target.value })}>
          {filters.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></Field>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ingredient category">
        {["", ...new Set(items.map((item) => item.category))].map((value) => <button key={value} type="button" aria-pressed={category === value}
          className={cn("min-h-11 rounded-full border border-control-border px-3 text-xs font-medium hover:bg-muted",
            category === value && "border-accent-text bg-warning-subtle text-accent-text")}
          onClick={() => setCategory(value)}>{value || "All categories"}</button>)}
      </div>
    </Card>
    <InventoryTable label="Ingredient stock" rows={shown} rowKey={(item) => item.id} empty="No ingredients match"
      motionView={JSON.stringify([status, category, query.trim().toLowerCase()])}
      description={items.length ? "Change the category, status, or search." : "Add an ingredient to begin tracking stock."}
      columns={[
        { label: "Ingredient", primary: true, className: "md:min-w-32", render: (item) => item.name },
        { label: "Category", render: (item) => item.category },
        { label: "On hand", className: "md:min-w-21", render: (item) => <StockQuantity item={item} /> },
        { label: "Reorder level", render: (item) => showQuantity(item.lowStockThreshold, item.unit) },
        { label: "Status", render: (item) => <div className="flex flex-wrap gap-1">
          {item.isActive ? <StockStatus key={item.status} item={item} /> : <StatusBadge label="Archived" />}
          {item.needsStockCount && <StatusBadge label="Needs count" tone="warning" />}
        </div> },
        { label: "Unit cost", className: "md:min-w-27", render: (item) => showCost(item.unitCost, item.unit) },
        { label: "Stock value", render: (item) => money.format(value(item)) },
        { label: "Last restocked", render: (item) => showDate(item.lastRestockedAt) },
        { label: "Days left", render: (item) => usage.get(item.id)?.estimatedDaysLeft ?? "—" },
        { label: "Actions", className: "md:min-w-30", render: (item) => <select className={control}
          aria-label={`Actions for ${item.name}`} value="" onChange={(event) => {
            opener.current = event.currentTarget;
            const action = event.target.value;
            if (action === "history") navigate("movements", { ingredient: item.id });
            else if (action === "restock") navigate("purchases", { ingredient: item.id });
            else if (action) setDialog({ kind: action as Action, item });
          }}>
          <option value="">Actions</option>
          {item.isActive && baseUnit(item.unit) && <><option value="restock">Restock</option><option value="adjust">Adjust</option>
            <option value="waste">Waste</option></>}
          <option value="history">History</option>
          {baseUnit(item.unit) && <option value="edit">Edit</option>}
          <option value={item.isActive ? "archive" : "restore"}>{item.isActive ? "Archive" : "Restore"}</option>
          {item.canDelete && <option value="delete">Delete</option>}
        </select> },
      ]} />
    {dialog && <StockDialog dialog={dialog} close={() => setDialog(undefined)} refresh={refresh} opener={opener} />}
  </div>;
}
