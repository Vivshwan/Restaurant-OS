"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { AdminRows } from "@/components/admin/admin-rows";
import { AdminTable } from "@/components/admin/admin-table";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/skeleton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatInventoryQuantity, inventoryBaseUnitSchema, parseInventoryQuantity, type InventoryBaseUnit } from "@/lib/inventory-units";
import { cn } from "@/lib/utils";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";

export const paths = {
  stock: "/api/admin/inventory",
  mappings: "/api/admin/inventory/mappings",
  operations: "/api/admin/inventory/operations",
  report: "/api/admin/inventory/report",
};

export const categories = ["Produce", "Dairy", "Meat & seafood", "Bakery & dry goods", "Prepared items", "Frozen",
  "Sauces & condiments", "Oils", "Beverages", "Uncategorized"];
export const control = "min-h-11 w-full min-w-0 rounded-control border border-control-border bg-muted px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70";
export const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });
const unitMoney = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 6 });
const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" });
const timestamp = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
export const showDate = (value: string | null) => value ? date.format(new Date(value)) : "—";
export const showTime = (value: string) => timestamp.format(new Date(value));
export const baseUnit = (unit: string) => inventoryBaseUnitSchema.safeParse(unit).data;
export const costScale = (unit: string) => unit === "g" || unit === "ml" ? 1000 : 1;
export const costUnit = (unit: string) => unit === "g" ? "kg" : unit === "ml" ? "l" : unit === "pcs" ? "piece" : unit;
export const showCost = (value: string | number, unit: string) => `${unitMoney.format(Number(value) * costScale(unit))} / ${costUnit(unit)}`;

export function showQuantity(value: string | number | null, unit: string) {
  if (value === null) return "—";
  const base = baseUnit(unit);
  return base ? formatInventoryQuantity(value, base) : `${number.format(Number(value))} ${unit}`;
}

export function quantityInput(value: string, unit: InventoryBaseUnit) {
  const input = value.trim();
  return /[a-z]$/i.test(input) ? input : `${input} ${unit}`;
}

export function parseQuantity(value: string, unit: string) {
  if (!value.trim()) throw new Error("Enter a quantity.");
  const base = baseUnit(unit);
  if (!base) throw new Error("This ingredient uses a legacy unit. Update its stock after it has been reconciled.");
  try {
    return parseInventoryQuantity(quantityInput(value, base), base).quantity;
  } catch {
    throw new Error(`Enter a quantity in ${base === "g" ? "g or kg" : base === "ml" ? "ml or l" : "pcs"} with up to three decimal places in the base unit.`);
  }
}

export function unitsMessage(error: unknown) {
  return error instanceof Error ? error.message : "Check the quantities and try again.";
}

export function activeIngredients(items: AdminInventoryItem[]) {
  return items.filter(({ isActive, unit }) => isActive && baseUnit(unit));
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <label className={cn("grid min-w-0 content-start gap-1.5 text-sm font-medium", className)}><span>{label}</span>{children}</label>;
}

export function IngredientPicker({ items, value, onChange, label = "Ingredient", disabled }: {
  items: AdminInventoryItem[]; value: string; onChange: (id: string) => void; label?: string; disabled?: boolean;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const selected = items.find((item) => item.id === value);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const matches = items.filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 40);
  useEffect(() => {
    if (open && index >= 0) document.getElementById(`${id}-choice-${index}`)?.scrollIntoView({ block: "nearest" });
  }, [open, id, index]);
  function choose(item: AdminInventoryItem) {
    onChange(item.id);
    setOpen(false);
    setSearch("");
    setIndex(-1);
  }
  return <div className="relative min-w-0" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <Label htmlFor={id} className="mb-1.5 block">{label}</Label>
    <Input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-choices`}
      aria-activedescendant={open && index >= 0 ? `${id}-choice-${index}` : undefined} autoComplete="off" disabled={disabled}
      className="min-h-11" placeholder="Search ingredients" value={open ? search : selected?.name ?? ""}
      onFocus={() => { setSearch(""); setOpen(true); setIndex(-1); }}
      onChange={(event) => { setSearch(event.target.value); setIndex(-1); setOpen(true); }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation(); setOpen(false);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault(); setOpen(true);
          setIndex((current) => matches.length ? (event.key === "ArrowDown"
            ? (current + 1) % matches.length : (current <= 0 ? matches.length - 1 : current - 1)) : -1);
        } else if (event.key === "Enter" && open) {
          event.preventDefault();
          if (matches[index]) choose(matches[index]);
        }
      }} />
    {open && <ul id={`${id}-choices`} role="listbox" aria-label={label}
      className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-control border border-control-border bg-card p-1 shadow-overlay">
      {matches.map((item, optionIndex) => <li key={item.id} id={`${id}-choice-${optionIndex}`} role="option"
        aria-selected={index === optionIndex} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}
        className={cn("cursor-pointer rounded-control px-3 py-2.5 text-sm hover:bg-muted", index === optionIndex && "bg-muted text-accent-text")}>
        {item.name}<span className="ml-2 text-xs text-muted-foreground">({item.unit})</span>
      </li>)}
      {!matches.length && <li role="presentation" className="px-3 py-2 text-sm text-muted-foreground">No matching ingredients.</li>}
    </ul>}
  </div>;
}

export function useInventoryResource<T>(url: string | null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ url: string; data?: T; error?: string }>();
  const key = `${url ?? ""}|${version}`;
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url!, { cache: "no-store", signal: controller.signal });
        const data = await response.json() as { success: true; data: T } | { success: false; error: string };
        if (!controller.signal.aborted) {
          if (data.success && response.ok) setResult({ url: url!, data: data.data });
          else setResult({ url: url!, error: data.success ? "The server could not load this data." : data.error });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ url: url!, error: "Check your connection and try again." });
      }
    }
    void load();
    return () => controller.abort();
  }, [url, key]);
  return { data: result?.url === url ? result?.data : undefined, error: result?.url === url ? result?.error : undefined,
    refresh: () => setVersion((value) => value + 1) };
}

export function ResourceState({ error, refresh, label }: { error?: string; refresh: () => void; label: string }) {
  return error ? <ErrorState title={`Could not load ${label}`} description={error}>
    <Button variant="outline" onClick={refresh}>Retry</Button>
  </ErrorState> : <TableSkeleton label={`Loading ${label}`} />;
}

export type TableColumn<T> = { label: string; render: (row: T) => ReactNode; className?: string; primary?: boolean };
export function InventoryTable<T>({ label, columns, rows, rowKey, empty, description, mobileScroll, motionView }: {
  label: string; columns: TableColumn<T>[]; rows: T[]; rowKey: (row: T) => string;
  empty: string; description?: string; mobileScroll?: boolean; motionView?: string;
}) {
  if (!rows.length) return <Card className="p-4"><EmptyState title={empty} description={description} /></Card>;
  return <Card className={cn("min-w-0 overflow-hidden", mobileScroll &&
    "max-md:[&_[role=region]]:max-h-[min(48dvh,26rem)] max-md:[&_[role=region]]:overflow-y-auto")}>
    <AdminTable aria-label={label} stacked keyboardScroll className="text-sm tabular-nums">
      <TableHeader><TableRow>{columns.map((column) => <TableHead key={column.label} scope="col">{column.label}</TableHead>)}</TableRow></TableHeader>
      <AdminRows name={label} view={motionView} mutable={motionView !== undefined}>{rows.map((row) => <TableRow key={rowKey(row)} className="max-md:odd:bg-card max-md:even:bg-muted/30">
        {columns.map((column) => <TableCell key={column.label} className={cn("whitespace-normal align-top", column.className)}>
          <div className={column.primary ? "font-semibold" : "max-md:grid max-md:grid-cols-[minmax(85px,35%)_minmax(0,1fr)] max-md:items-start max-md:gap-2"}>
            {!column.primary && <span className="text-xs text-muted-foreground md:hidden" aria-hidden="true">{column.label}</span>}
            <div className="min-w-0 wrap-break-word">{column.render(row)}</div>
          </div>
        </TableCell>)}
      </TableRow>)}</AdminRows>
    </AdminTable>
  </Card>;
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-panel">{title}</h2>{action}</div>;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const value = (cell: string | number) => {
    const text = String(cell);
    const safe = typeof cell === "string" && (/^[\t\r\n]/.test(cell) || /^\s*[=+@-]/.test(cell)) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const href = URL.createObjectURL(new Blob(["\uFEFF", rows.map((row) => row.map(value).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
