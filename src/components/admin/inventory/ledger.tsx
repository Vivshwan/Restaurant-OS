"use client";

import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import type { InventoryLedger } from "@/services/inventory/ledger";
import { control, Field, InventoryTable, money, paths, ResourceState, SectionHeading, showCost, showDate, showQuantity, showTime,
  useInventoryResource, type TableColumn } from "./shared";

type Movement = InventoryLedger["rows"][number];
const types = {
  RESTOCK: { label: "Restock", tone: "success" },
  ORDER_DEDUCTION: { label: "Order deduction", tone: "info" },
  MANUAL_ADJUSTMENT: { label: "Adjustment", tone: "neutral" },
  STOCK_COUNT: { label: "Stock count", tone: "info" },
  WASTAGE: { label: "Wastage", tone: "danger" },
  CANCEL_RESTORE: { label: "Cancellation restore", tone: "success" },
} as const;
const signed = (row: Movement) => `${Number(row.quantityChange) > 0 ? "+" : ""}${showQuantity(row.quantityChange, row.ingredient.unit)}`;
const amount = (value: string | null) => value === null ? "—" : money.format(Number(value));
const ingredient: TableColumn<Movement> = { label: "Ingredient", primary: true, render: (row) => row.ingredient.name };
const date: TableColumn<Movement> = { label: "Date and time", className: "md:min-w-30", render: (row) => showTime(row.createdAt) };
const ledgerColumns: TableColumn<Movement>[] = [
  date, ingredient, { label: "Type", render: (row) => <StatusBadge {...types[row.type]} /> },
  { label: "Change", render: (row) => <div className="space-y-1"><p>{signed(row)}</p>
    {Number(row.shortfall) > 0 && <StatusBadge label={`Short ${showQuantity(row.shortfall, row.ingredient.unit)}`} tone="warning" />}</div> },
  { label: "Balance", render: (row) => showQuantity(row.balanceAfter, row.ingredient.unit) },
  { label: "Unit cost", render: (row) => row.unitCost === null ? "—" : showCost(row.unitCost, row.ingredient.unit) },
  { label: "Value", render: (row) => amount(row.value) },
  { label: "Reason", render: (row) => row.reason ?? "—" },
  { label: "Order", render: (row) => row.orderId ?
    <Link className="inline-flex min-h-11 items-center text-accent-text underline underline-offset-2" href={`/admin/orders/history?order=${encodeURIComponent(row.orderId)}`}>
      #{row.orderId.slice(-6).toUpperCase()}<span className="sr-only"> order details</span>
    </Link> : "—" },
  { label: "User", render: (row) => row.actor ?? "—" },
];
const purchaseColumns: TableColumn<Movement>[] = [
  { label: "Invoice date", render: (row) => showDate(row.invoiceDate) },
  { label: "Supplier", render: (row) => row.supplierName ?? "—" },
  { label: "Invoice", render: (row) => row.invoiceNumber ?? "—" }, ingredient,
  { label: "Quantity", render: (row) => showQuantity(row.quantityChange, row.ingredient.unit) },
  { label: "Cost", render: (row) => amount(row.value) },
];
const wasteColumns: TableColumn<Movement>[] = [
  date, ingredient, { label: "Change", render: signed }, { label: "Value", render: (row) => amount(row.value) },
  { label: "Reason", render: (row) => row.reason ?? "—" }, { label: "User", render: (row) => row.actor ?? "—" },
];

export function LedgerPanel({ kind, items, initialIngredient = "", revision = 0 }: {
  kind: "all" | "purchases" | "waste"; items: AdminInventoryItem[]; initialIngredient?: string; revision?: number;
}) {
  const [filters, setFilters] = useState(() => initialIngredient ? { ingredient: initialIngredient } : {} as Record<string, string>);
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ ...filters, kind });
  const url = `${paths.operations}?${params.toString()}`;
  const resource = useInventoryResource<InventoryLedger>(`${url}&page=${page}&refresh=${revision}`);
  const title = kind === "all" ? "Movement ledger" : kind === "purchases" ? "Recent purchases" : "Recent wastage";

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = [...new FormData(event.currentTarget)].flatMap(([key, value]) =>
      typeof value === "string" && value.trim() ? [[key, value.trim()]] : []);
    setPage(1);
    setFilters(Object.fromEntries(entries));
  }

  return <div className="min-w-0 max-w-full space-y-3 overflow-x-clip [overflow-clip-margin:4px]">
    <SectionHeading title={title} action={kind === "all" && <Button variant="outline" asChild>
      <a href={`${url}&export=csv`}><Download className="size-4" aria-hidden="true" />Export CSV</a>
    </Button>} />
    <Card className="p-4">
      <form className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6" onSubmit={apply}>
        <Field label="Ingredient"><select className={control} name="ingredient" defaultValue={initialIngredient}>
          <option value="">All ingredients</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></Field>
        {kind === "all" && <Field label="Movement type"><select className={control} name="type">
          <option value="">All types</option>{Object.entries(types).map(([key, type]) => <option value={key} key={key}>{type.label}</option>)}
        </select></Field>}
        {kind === "purchases" && <><Field label="Supplier"><Input name="supplier" maxLength={120} /></Field>
          <Field label="Invoice number"><Input name="invoice" maxLength={120} /></Field></>}
        <Field label={kind === "purchases" ? "Invoice date from" : "From"}><Input type="date" name="from" /></Field>
        <Field label={kind === "purchases" ? "Invoice date to" : "To"}><Input type="date" name="to" /></Field>
        {kind === "all" && <Field label="Order reference"><Input name="order" placeholder="Order ID or suffix" maxLength={128} /></Field>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Apply</Button>
          <Button type="reset" variant="outline" onClick={() => { setFilters(initialIngredient ? { ingredient: initialIngredient } : {}); setPage(1); }}>Reset</Button>
        </div>
      </form>
    </Card>
    {resource.data ? <>
      <InventoryTable label={title} rows={resource.data.rows} rowKey={(row) => row.id}
        columns={kind === "all" ? ledgerColumns : kind === "purchases" ? purchaseColumns : wasteColumns}
        empty={kind === "all" ? "No stock movements match" : kind === "purchases" ? "No stock purchases match" : "No wastage entries match"}
        description="Entries appear here when stock is recorded. Try changing the filters." />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground" aria-live="polite">{resource.data.total} entries · Page {resource.data.page} of {resource.data.pages}</p>
        <div className="flex gap-2">
          <Button variant="outline" disabled={resource.data.page <= 1} onClick={() => setPage(resource.data!.page - 1)}>
            <ChevronLeft className="size-4" aria-hidden="true" />Previous
          </Button>
          <Button variant="outline" disabled={resource.data.page >= resource.data.pages} onClick={() => setPage(resource.data!.page + 1)}>
            Next<ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </> : <ResourceState error={resource.error} refresh={resource.refresh} label={title.toLowerCase()} />}
  </div>;
}
