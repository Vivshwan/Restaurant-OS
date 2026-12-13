"use client";

import { useState, useSyncExternalStore } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import type { InventoryReport } from "@/services/inventory/reporting";
import { LedgerPanel } from "./inventory/ledger";
import { RecipesTab, type InventoryMappings } from "./inventory/recipes";
import { ReorderTab } from "./inventory/reorder";
import { paths, ResourceState, useInventoryResource } from "./inventory/shared";
import { StockTab } from "./inventory/stock";
import { CountAndWasteTab, PurchasesTab } from "./inventory/transactions";

const tabs = [
  ["stock", "Stock"], ["recipes", "Recipes"], ["purchases", "Purchases"], ["count-and-waste", "Count and waste"],
  ["movements", "Movements"], ["reorder", "Reorder list"],
] as const;

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

function navigate(tab: string, params?: Record<string, string>) {
  const query = params ? `?${new URLSearchParams(params)}` : "";
  window.location.hash = `${tab}${query}`;
}

export function InventoryManager() {
  const [tabName, search = ""] = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "stock").split("?");
  const tab = tabs.find(([key]) => key === tabName)?.[0] ?? "stock";
  const query = new URLSearchParams(search);
  const ingredient = query.get("ingredient") ?? "";
  const [revision, setRevision] = useState(0);
  const stock = useInventoryResource<AdminInventoryItem[]>(paths.stock);
  const report = useInventoryResource<InventoryReport>(tab === "stock" || tab === "recipes" || tab === "reorder" ? paths.report : null);
  const mappings = useInventoryResource<InventoryMappings>(tab === "recipes" ? paths.mappings : null);

  function refresh() {
    stock.refresh();
    report.refresh();
    mappings.refresh();
    setRevision((value) => value + 1);
  }

  const stockOrError = stock.data ? null : <ResourceState error={stock.error} refresh={stock.refresh} label="ingredients" />;
  const reportOrError = report.data ? null : <ResourceState error={report.error} refresh={report.refresh} label="inventory report" />;
  return <Tabs value={tab} onValueChange={(value) => navigate(value)} activationMode="manual" className="min-w-0">
    <TabsList aria-label="Inventory views" className="print:hidden">
      {tabs.map(([key, label]) => <TabsTrigger key={key} value={key}>{label}</TabsTrigger>)}
    </TabsList>
    <TabsContent value="stock">{stock.data && report.data ?
      <StockTab items={stock.data} report={report.data} status={query.get("status") ?? "all"} navigate={navigate} refresh={refresh} /> :
      stockOrError ?? reportOrError}</TabsContent>
    <TabsContent value="recipes">{stock.data && report.data && mappings.data ?
      <RecipesTab items={stock.data} report={report.data} mappings={mappings.data} dishId={query.get("dish") ?? undefined} navigate={navigate} refresh={refresh} /> :
      stockOrError ?? reportOrError ?? <ResourceState error={mappings.error} refresh={mappings.refresh} label="recipes" />}</TabsContent>
    <TabsContent value="purchases">{stock.data ?
      <PurchasesTab key={ingredient} items={stock.data} initialIngredient={ingredient} refresh={refresh} revision={revision} /> : stockOrError}</TabsContent>
    <TabsContent value="count-and-waste">{stock.data ?
      <CountAndWasteTab items={stock.data} refresh={refresh} revision={revision} /> : stockOrError}</TabsContent>
    <TabsContent value="movements">{stock.data ?
      <LedgerPanel key={ingredient} kind="all" items={stock.data} initialIngredient={ingredient} revision={revision} /> : stockOrError}</TabsContent>
    <TabsContent value="reorder">{stock.data && report.data ?
      <ReorderTab items={stock.data} report={report.data} /> : stockOrError ?? reportOrError}</TabsContent>
  </Tabs>;
}
