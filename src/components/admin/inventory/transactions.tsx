"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/admin/form-error";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import { inventoryOperationSchema, wastageReasons } from "@/validations/inventory";
import { LedgerPanel } from "./ledger";
import { activeIngredients, baseUnit, control, Field, IngredientPicker, InventoryTable, money, parseQuantity, paths,
  quantityInput, SectionHeading, showCost, showQuantity, unitsMessage } from "./shared";

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export function WastageFields({ unit }: { unit: string }) {
  return <>
    <Field label={`Quantity wasted (${unit})`}><Input name="quantity" required placeholder={`100 ${unit}`} /></Field>
    <Field label="Reason"><select name="reason" className={control} required defaultValue="">
      <option value="" disabled>Select a reason</option>{wastageReasons.map((reason) => <option key={reason}>{reason}</option>)}
    </select></Field>
    <Field label="Note (optional)"><textarea name="note" className={control} maxLength={500} rows={2} /></Field>
  </>;
}

export function wastageInput(form: FormData, item: AdminInventoryItem) {
  const quantity = text(form, "quantity");
  parseQuantity(quantity, item.unit);
  return { action: "wastage", id: item.id, quantity: quantityInput(quantity, baseUnit(item.unit)!),
    reason: text(form, "reason"), note: text(form, "note") || undefined };
}

type PurchaseLine = { key: string; id: string; quantity: string; totalCost: string };
const nextLine = (id = ""): PurchaseLine => ({ key: crypto.randomUUID(), id, quantity: "", totalCost: "" });
const today = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

function previewCost(item: AdminInventoryItem | undefined, quantity: string, totalCost: string) {
  if (!item || !totalCost.trim() || !/^\d+(?:\.\d{1,6})?$/.test(totalCost)) return null;
  try {
    const incoming = parseQuantity(quantity, item.unit);
    if (incoming <= 0) return null;
    const onHand = Math.max(0, Number(item.quantity));
    const incomingCost = Number((Number(totalCost) / incoming).toFixed(6));
    return Number(((onHand * Number(item.unitCost) + incoming * incomingCost) / (onHand + incoming)).toFixed(6));
  } catch {
    return null;
  }
}

export function PurchasesTab({ items, initialIngredient, refresh, revision }: {
  items: AdminInventoryItem[]; initialIngredient?: string; refresh: () => void; revision: number;
}) {
  const available = activeIngredients(items);
  const initial = available.find(({ id }) => id === initialIngredient);
  const [lines, setLines] = useState<PurchaseLine[]>([{ key: "first", id: initial?.id ?? "", quantity: "", totalCost: "" }]);
  const [error, setError] = useState("");
  const mutation = useAdminMutation(paths.operations, inventoryOperationSchema, { onSuccess: refresh, sendOriginal: true });
  const total = lines.reduce((sum, line) => sum + (Number(line.totalCost) || 0), 0);

  function update(key: string, change: Partial<PurchaseLine>) {
    setLines((previous) => previous.map((line) => line.key === key ? { ...line, ...change } : line));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    setError("");
    try {
      const receipt = lines.map(({ id, quantity, totalCost }) => {
        const item = available.find((item) => item.id === id);
        if (!item) throw new Error("Choose an ingredient for each purchase line.");
        parseQuantity(quantity, item.unit);
        return { id, quantity: quantityInput(quantity, baseUnit(item.unit)!), totalCost: totalCost.trim() };
      });
      if (await mutation.submit({ action: "purchase", supplier: text(form, "supplier"), invoiceNumber: text(form, "invoice"),
        invoiceDate: text(form, "date"), lines: receipt }, setError)) {
        target.reset();
        setLines([nextLine()]);
      }
    } catch (cause) { setError(unitsMessage(cause)); }
  }

  return <div className="space-y-6">
    <Card className="p-4 sm:p-5">
      <SectionHeading title="Record a purchase" />
      {available.length ? <form className="mt-4 space-y-4" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Supplier"><Input name="supplier" required maxLength={120} defaultValue={initial?.supplierName ?? ""} /></Field>
          <Field label="Invoice number"><Input name="invoice" required maxLength={120} /></Field>
          <Field label="Invoice date"><Input name="date" type="date" required defaultValue={today()} /></Field>
        </div>
        <div className="space-y-3">
          {lines.map((line, index) => {
            const item = available.find(({ id }) => id === line.id);
            const next = previewCost(item, line.quantity, line.totalCost);
            return <fieldset key={line.key} className="grid items-start gap-3 rounded-surface border border-border p-3 md:grid-cols-[minmax(10rem,2fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_auto]">
              <legend className="px-1 text-xs font-semibold text-muted-foreground">Item {index + 1}</legend>
              <IngredientPicker items={available} value={line.id} onChange={(id) => update(line.key, { id })} />
              <Field label={item ? `Quantity (${item.unit})` : "Quantity with unit"}><Input required value={line.quantity} placeholder="2 kg"
                onChange={(event) => update(line.key, { quantity: event.target.value })} /></Field>
              <Field label="Total line cost (₹)"><Input required inputMode="decimal" value={line.totalCost}
                onChange={(event) => update(line.key, { totalCost: event.target.value })} /></Field>
              <Button variant="outline" disabled={lines.length === 1} type="button" className="md:mt-6" aria-label={`Remove purchase item ${index + 1}`}
                onClick={() => setLines((previous) => previous.filter(({ key }) => key !== line.key))}><Trash2 className="size-4" aria-hidden="true" />Remove</Button>
              {item && next !== null && <p className="text-sm text-muted-foreground md:col-span-4">
                Average cost {showCost(item.unitCost, item.unit)} → <span className="font-semibold text-accent-text">{showCost(next, item.unit)}</span>
              </p>}
            </fieldset>;
          })}
        </div>
        <FormError message={error} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={lines.length >= 100} onClick={() => setLines((previous) => [...previous, nextLine()])}>
            <Plus className="size-4" aria-hidden="true" />Add item
          </Button>
          <div className="flex flex-wrap items-center gap-3"><p className="text-sm" aria-live="polite">Invoice total <strong>{money.format(total)}</strong></p>
            <Button disabled={mutation.pending}>{mutation.pending ? "Saving…" : "Save purchase"}</Button>
          </div>
        </div>
      </form> : <EmptyState title="No ingredients available for purchase" description="Add an active ingredient with a supported base unit on Stock." />}
    </Card>
    <LedgerPanel kind="purchases" items={items} revision={revision} />
  </div>;
}

function countPreview(item: AdminInventoryItem, value: string) {
  try {
    const counted = parseQuantity(value, item.unit);
    if (counted < 0) return null;
    const expected = Math.round(Number(item.quantity) * 1000);
    const delta = Math.round(counted * 1000) - expected;
    const difference = delta / 1000;
    return { difference, value: difference * Number(item.unitCost), needsNote: Math.abs(delta) * 10 > Math.abs(expected) };
  } catch { return null; }
}

export function CountAndWasteTab({ items, refresh, revision }: { items: AdminInventoryItem[]; refresh: () => void; revision: number }) {
  const available = activeIngredients(items);
  const [category, setCategory] = useState("");
  const [count, setCount] = useState<Record<string, { quantity?: string; note?: string }>>({});
  const [ingredient, setIngredient] = useState("");
  const [countError, setCountError] = useState("");
  const [wasteError, setWasteError] = useState("");
  const countMutation = useAdminMutation(paths.operations, inventoryOperationSchema, { onSuccess: refresh, sendOriginal: true });
  const wasteMutation = useAdminMutation(paths.operations, inventoryOperationSchema, { onSuccess: refresh, sendOriginal: true });
  const visible = available.filter((item) => !category || item.category === category);
  const selection = visible.filter(({ id }) => count[id]?.quantity?.trim());
  const wasteItem = available.find(({ id }) => id === ingredient);

  async function saveCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCountError("");
    try {
      const lines = selection.map((item) => {
        const { quantity = "", note } = count[item.id];
        parseQuantity(quantity, item.unit);
        return { id: item.id, quantity: quantityInput(quantity, baseUnit(item.unit)!), note: note?.trim() || undefined };
      });
      if (await countMutation.submit({ action: "count", lines }, setCountError)) {
        setCount((previous) => Object.fromEntries(Object.entries(previous).filter(([id]) => !selection.some((item) => item.id === id))));
      }
    } catch (cause) { setCountError(unitsMessage(cause)); }
  }
  async function saveWaste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWasteError("");
    if (!wasteItem) { setWasteError("Choose an ingredient."); return; }
    const target = event.currentTarget;
    try {
      if (await wasteMutation.submit(wastageInput(new FormData(target), wasteItem), setWasteError)) {
        target.reset();
        setIngredient("");
      }
    } catch (cause) { setWasteError(unitsMessage(cause)); }
  }
  return <div className="space-y-6">
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
      <Card className="min-w-0 space-y-3 p-4">
        <SectionHeading title="Stock count" />
        <form className="space-y-3" onSubmit={saveCount}>
          <Field label="Category" className="max-w-xs"><select className={control} value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>{[...new Set(available.map((item) => item.category))].map((key) => <option key={key}>{key}</option>)}
          </select></Field>
          <InventoryTable label="Stock count sheet" rows={visible} rowKey={(item) => item.id} empty="No countable ingredients" mobileScroll
            description="Choose another category or add an active ingredient."
            columns={[
              { label: "Ingredient", primary: true, render: (item) => <>{item.name}{item.needsStockCount && <div className="mt-1"><StatusBadge label="Needs count" tone="warning" /></div>}</> },
              { label: "On hand", render: (item) => showQuantity(item.quantity, item.unit) },
              { label: "Counted", className: "md:min-w-26", render: (item) => <Input aria-label={`Counted ${item.name} (${item.unit})`} value={count[item.id]?.quantity ?? ""}
                onChange={(event) => { const quantity = event.target.value; setCount((prior) => ({ ...prior, [item.id]: { ...prior[item.id], quantity } })); }}
                placeholder={item.unit} /> },
              { label: "Variance", render: (item) => {
                const preview = countPreview(item, count[item.id]?.quantity ?? "");
                return preview ? <>{preview.difference > 0 ? "+" : ""}{showQuantity(preview.difference, item.unit)}
                  <span className="block text-xs text-muted-foreground">{money.format(preview.value)}</span></> : "—";
              } },
              { label: "Note", className: "md:min-w-32", render: (item) => {
                const required = countPreview(item, count[item.id]?.quantity ?? "")?.needsNote;
                return <div className="space-y-1">
                  <Input aria-label={`Count note for ${item.name}`} maxLength={500} value={count[item.id]?.note ?? ""} required={required}
                    placeholder={required ? "Required" : "Optional"} onChange={(event) => {
                      const note = event.target.value; setCount((prior) => ({ ...prior, [item.id]: { ...prior[item.id], note } }));
                    }} />
                  {required && <StatusBadge label="Over 10% variance" tone="warning" />}
                </div>;
              } },
            ]} />
          <FormError message={countError} />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-sm text-muted-foreground" aria-live="polite">{selection.length} counts entered</span>
            <Button disabled={!selection.length || countMutation.pending}>{countMutation.pending ? "Saving…" : "Submit stock count"}</Button>
          </div>
        </form>
      </Card>
      <Card className="space-y-3 p-4">
        <SectionHeading title="Record wastage" />
        {available.length ? <form className="space-y-3" onSubmit={saveWaste}>
          <IngredientPicker items={available} value={ingredient} onChange={setIngredient} />
          {wasteItem && <p className="text-xs text-muted-foreground">On hand {showQuantity(wasteItem.quantity, wasteItem.unit)}</p>}
          <WastageFields unit={wasteItem?.unit ?? "base unit"} />
          <FormError message={wasteError} />
          <Button disabled={wasteMutation.pending}>{wasteMutation.pending ? "Saving…" : "Record wastage"}</Button>
        </form> : <EmptyState title="No active ingredients" description="Add an ingredient on Stock before recording wastage." />}
      </Card>
    </div>
    <LedgerPanel kind="waste" items={items} revision={revision} />
  </div>;
}
