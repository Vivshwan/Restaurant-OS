"use client";

import { Download, Printer } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import type { InventoryReport } from "@/services/inventory/reporting";
import { downloadCsv, InventoryTable, SectionHeading, showQuantity } from "./shared";
import "./reorder-print.css";

export function ReorderTab({ items, report }: { items: AdminInventoryItem[]; report: InventoryReport }) {
  const lookup = new Map(items.map((item) => [item.id, item]));
  const groups = [...report.reorder].sort((a, b) => (a.supplier ?? "\uffff").localeCompare(b.supplier ?? "\uffff"));
  function exportList() {
    downloadCsv("inventory-reorder.csv", [
      ["Supplier", "Ingredient", "Base unit", "On hand", "Reorder level", "Suggested quantity"],
      ...groups.flatMap(({ supplier, ingredients }) => ingredients.map((row) => [
        supplier ?? "No supplier assigned", row.name, row.unit, Number(lookup.get(row.id)?.quantity ?? 0),
        Number(lookup.get(row.id)?.lowStockThreshold ?? 0), Number(row.suggestedQuantity),
      ])),
    ]);
  }
  return <div className="inventory-print space-y-4">
    <SectionHeading title="Reorder list" action={<div className="inventory-print-hide flex flex-wrap gap-2">
      <Button variant="outline" disabled={!groups.length} onClick={exportList}><Download className="size-4" aria-hidden="true" />Export CSV</Button>
      <Button variant="outline" disabled={!groups.length} onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" />Print list</Button>
    </div>} />
    {groups.length ? groups.map(({ supplier, ingredients }) => <section key={supplier ?? "__unassigned"} className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="wrap-break-word text-sm font-semibold">{supplier ?? "No supplier assigned"}</h3>
        <span className="text-xs text-muted-foreground">{ingredients.length} {ingredients.length === 1 ? "ingredient" : "ingredients"}</span>
      </div>
      <InventoryTable label={supplier ?? "No supplier assigned"} rows={ingredients} rowKey={(row) => row.id} empty="No reorder entries"
        columns={[
          { label: "Ingredient", primary: true, render: (row) => row.name },
          { label: "On hand", render: (row) => showQuantity(lookup.get(row.id)?.quantity ?? null, row.unit) },
          { label: "Reorder level", render: (row) => showQuantity(lookup.get(row.id)?.lowStockThreshold ?? null, row.unit) },
          { label: "Status", render: (row) => lookup.get(row.id)?.status === "OUT" ?
            <StatusBadge label="Out" tone="danger" /> : <StatusBadge label="Low" tone="warning" /> },
          { label: "Suggested quantity", render: (row) => <strong className="text-accent-text">{showQuantity(row.suggestedQuantity, row.unit)}</strong> },
        ]} />
    </section>) : <Card className="p-4"><EmptyState title="Nothing to reorder" description="Active ingredients appear here when stock reaches their reorder level." /></Card>}
  </div>;
}
