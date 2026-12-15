"use client";

import { Copy, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { ConfirmAdminAction } from "@/components/admin/confirm-admin-action";
import { FormError } from "@/components/admin/form-error";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import { cn } from "@/lib/utils";
import type { AdminInventoryItem } from "@/services/inventory-admin.service";
import type { getInventoryMappings } from "@/services/inventory/mappings";
import type { InventoryReport } from "@/services/inventory/reporting";
import { inventoryMappingSchema } from "@/validations/inventory";
import { z } from "zod";
import { activeIngredients, control, Field, IngredientPicker, money, parseQuantity, paths,
  SectionHeading, showQuantity, unitsMessage } from "./shared";

export type InventoryMappings = Awaited<ReturnType<typeof getInventoryMappings>>;
type RecipeDish = InventoryMappings["categories"][number]["dishes"][number];
type DishMapping = InventoryMappings["dishes"][number];
type IngredientLine = { inventoryItemId: string; quantity: string; scalesWithVariant?: boolean };
type DraftLine = IngredientLine & { key: string };
type DraftComponent = DishMapping["components"][number] & { key: string };

function emptyLine(): DraftLine {
  return { key: crypto.randomUUID(), inventoryItemId: "", quantity: "" };
}

function draftLines(lines: IngredientLine[]): DraftLine[] {
  return lines.map((line, index) => ({ ...line, key: `${line.inventoryItemId}-${index}` }));
}

function IngredientRows({ lines, items, onChange, modifier }: {
  lines: DraftLine[]; items: AdminInventoryItem[]; onChange: (lines: DraftLine[]) => void; modifier?: boolean;
}) {
  function update(key: string, patch: Partial<DraftLine>) {
    onChange(lines.map((line) => line.key === key ? { ...line, ...patch } : line));
  }
  return <div className="space-y-2">
    {lines.map((line, index) => {
      const item = items.find(({ id }) => id === line.inventoryItemId);
      return <div key={line.key} className="grid items-start gap-2 rounded-control border border-border p-3 sm:grid-cols-[minmax(0,2fr)_minmax(6.5rem,1fr)_auto]">
        <IngredientPicker label={`Ingredient ${index + 1}`} items={items} value={line.inventoryItemId}
          onChange={(inventoryItemId) => update(line.key, { inventoryItemId })} />
        <Field label={item ? `Quantity (${item.unit})` : "Quantity with unit"}><Input value={line.quantity} required placeholder="150 g"
          onChange={(event) => update(line.key, { quantity: event.target.value })} /></Field>
        <Button type="button" variant="outline" className="sm:mt-6" aria-label={`Remove ingredient ${index + 1}`}
          onClick={() => onChange(lines.filter(({ key }) => key !== line.key))}><Trash2 className="size-4" aria-hidden="true" />Remove</Button>
        {modifier && <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-3">
          <Switch checked={line.scalesWithVariant ?? false} onCheckedChange={(scalesWithVariant) => update(line.key, { scalesWithVariant })} />
          Scales with size
        </label>}
      </div>;
    })}
    <Button type="button" variant="outline" disabled={lines.length >= 40}
      onClick={() => onChange([...lines, emptyLine()])}><Plus className="size-4" aria-hidden="true" />Add ingredient line</Button>
  </div>;
}

function encodeIngredients(lines: DraftLine[], items: AdminInventoryItem[]) {
  return lines.map(({ inventoryItemId, quantity, scalesWithVariant }) => {
    const item = items.find(({ id }) => id === inventoryItemId);
    if (!item?.isActive) throw new Error("Choose an active ingredient for each line.");
    return { inventoryItemId, quantity: String(parseQuantity(quantity, item.unit)), scalesWithVariant };
  });
}

function RecipePreview({ dish, report, items }: { dish: RecipeDish; report: InventoryReport; items: AdminInventoryItem[] }) {
  const costing = report.dishes.find(({ id }) => id === dish.id);
  if (!costing || costing.untracked) return <EmptyState title="No recipe to preview"
    description="Save ingredient lines or combo components to see quantities, costs, and availability." />;
  const portions = costing.variants.length ? costing.variants.map((entry) => ({
    ...entry, label: entry.name, factor: dish.variants.find(({ id }) => id === entry.id)?.portionFactor,
  })) : [{ ...costing, label: "Base portion", factor: undefined }];
  const byId = new Map(items.map((item) => [item.id, item]));
  return <div className="space-y-3">
    <h3 className="text-panel">Saved recipe preview</h3>
    <div className="grid gap-2 xl:grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))]">
      {portions.map((portion) => {
        const limit = portion.limitingIngredientId ? byId.get(portion.limitingIngredientId)?.name : undefined;
        const margin = portion.marginPercent === null ? null : Number(portion.marginPercent);
        return <section key={portion.id} className="min-w-0 space-y-2 rounded-surface border border-border p-3">
          <div>
            <h4 className="text-sm font-semibold">{portion.label}</h4>
            {portion.factor && <p className="text-xs text-muted-foreground">Portion factor {portion.factor}</p>}
          </div>
          {portion.canMake !== null && <div>
            <StatusBadge label={`Can make ${portion.canMake} portions`} tone={portion.canMake ? "success" : "danger"} />
            {limit && <p className="mt-1 text-xs text-muted-foreground">Limited by {limit}</p>}
          </div>}
          <dl className="grid grid-cols-[1fr_auto] gap-1 border-y border-border py-2 text-xs tabular-nums">
            <dt className="text-muted-foreground">Cost per portion</dt><dd>{money.format(Number(portion.costPerPortion))}</dd>
            <dt className="text-muted-foreground">Price</dt><dd>{money.format(Number(portion.price))}</dd>
            <dt className="text-muted-foreground">Margin</dt><dd>{money.format(Number(portion.margin))}{margin !== null && ` · ${margin.toFixed(1)}%`}</dd>
          </dl>
          {(portion.marginNegative || portion.marginBelowTarget) &&
            <StatusBadge label={portion.marginNegative ? "Negative margin" : "Margin below 25%"} tone={portion.marginNegative ? "danger" : "warning"} />}
          <ul className="space-y-1 text-xs">
            {portion.quantities.map(({ inventoryItemId, quantity }) => {
              const item = byId.get(inventoryItemId);
              return item && <li key={inventoryItemId} className="flex items-start justify-between gap-2">
                <span>{item.name}</span><span className="shrink-0 tabular-nums">{showQuantity(quantity, item.unit)}</span>
              </li>;
            })}
          </ul>
        </section>;
      })}
    </div>
  </div>;
}

function DishEditor({ dish, mapping, mappings, dishes, items, report, refresh }: {
  dish: RecipeDish; mapping?: DishMapping; mappings: InventoryMappings;
  dishes: RecipeDish[]; items: AdminInventoryItem[]; report: InventoryReport; refresh: () => void;
}) {
  const [lines, setLines] = useState(() => draftLines(mapping?.recipe ?? []));
  const [copyFrom, setCopyFrom] = useState("");
  const [components, setComponents] = useState<DraftComponent[]>(() =>
    mapping?.components.map((line, index) => ({ ...line, key: `component-${index}` })) ?? []);
  const [recipeError, setRecipeError] = useState("");
  const [comboError, setComboError] = useState("");
  const preview = useRef<HTMLDivElement>(null);
  const mutation = useAdminMutation(paths.mappings, inventoryMappingSchema, { onSuccess: refresh });
  const active = activeIngredients(items);
  const pickerItems = [...active, ...items.filter((item) => !active.includes(item) && lines.some((line) => line.inventoryItemId === item.id))];

  async function saveRecipe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecipeError("");
    try {
      await mutation.submit({ action: "recipe", id: dish.id, lines: encodeIngredients(lines, active) }, setRecipeError);
    } catch (cause) { setRecipeError(unitsMessage(cause)); }
  }
  async function saveComponents(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setComboError("");
    await mutation.submit({ action: "combo", id: dish.id, lines: components.map(({ key, ...line }) => {
      void key;
      return line;
    }) }, setComboError);
  }
  function patchComponent(key: string, patch: Partial<DraftComponent>) {
    setComponents((prior) => prior.map((line) => line.key === key ? { ...line, ...patch } : line));
  }

  return <Card className="min-w-0 space-y-5 p-4 sm:p-5">
    <SectionHeading title={dish.name} action={<Button variant="outline" onClick={() => {
      preview.current?.scrollIntoView({ block: "start" });
      preview.current?.focus({ preventScroll: true });
    }}>View portion preview</Button>} />
    <form className="space-y-3" onSubmit={saveRecipe}>
      <h3 className="text-sm font-semibold">{components.length ? "Direct ingredient lines" : "Base recipe"}</h3>
      <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Field label="Copy recipe from another dish"><select value={copyFrom} className={control} onChange={(event) => setCopyFrom(event.target.value)}>
          <option value="">Select a dish</option>{dishes.filter(({ id }) => id !== dish.id && mappings.dishes.some((entry) => entry.id === id && entry.recipe.length))
            .map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></Field>
        <Button type="button" variant="outline" disabled={!copyFrom} onClick={() => {
          setLines(draftLines(mappings.dishes.find(({ id }) => id === copyFrom)?.recipe ?? []));
          setRecipeError("");
        }}><Copy className="size-4" aria-hidden="true" />Copy lines</Button>
      </div>
      <IngredientRows items={pickerItems} lines={lines} onChange={setLines} />
      <FormError message={recipeError} />
      <Button disabled={mutation.pending}>Save recipe</Button>
    </form>
    <form className="space-y-3 border-t border-border pt-4" onSubmit={saveComponents}>
      <h3 className="text-sm font-semibold">Combo components</h3>
      {components.map((line, index) => {
        const selected = dishes.find(({ id }) => id === line.componentMenuItemId);
        return <div key={line.key} className="grid items-start gap-2 rounded-control border border-border p-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(5.5rem,.7fr)_auto]">
          <Field label={`Dish ${index + 1}`}><select required className={control} value={line.componentMenuItemId}
            onChange={(event) => patchComponent(line.key, { componentMenuItemId: event.target.value, componentVariantId: null })}>
            <option value="">Select a dish</option>{dishes.filter(({ id }) => id !== dish.id).map(({ id, name }) =>
              <option key={id} value={id}>{name}</option>)}
          </select></Field>
          <Field label="Size"><select className={control} value={line.componentVariantId ?? ""}
            onChange={(event) => patchComponent(line.key, { componentVariantId: event.target.value || null })}>
            <option value="">Base portion</option>{selected?.variants.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></Field>
          <Field label="Quantity"><Input value={line.quantity} inputMode="decimal" required
            onChange={(event) => patchComponent(line.key, { quantity: event.target.value })} /></Field>
          <Button type="button" variant="outline" className="sm:mt-6" aria-label={`Remove component ${index + 1}`}
            onClick={() => setComponents((prior) => prior.filter(({ key }) => key !== line.key))}>
            <Trash2 className="size-4" aria-hidden="true" />Remove
          </Button>
        </div>;
      })}
      <FormError message={comboError} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={components.length >= 20} onClick={() => setComponents((prior) => [...prior,
          { key: crypto.randomUUID(), componentMenuItemId: "", componentVariantId: null, quantity: "1" }])}>
          <Plus className="size-4" aria-hidden="true" />Add component
        </Button>
        {(components.length > 0 || !!mapping?.components.length) && <Button disabled={mutation.pending}>Save components</Button>}
      </div>
    </form>
    <div ref={preview} tabIndex={-1} className="border-t border-border pt-4"><RecipePreview dish={dish} report={report} items={items} /></div>
  </Card>;
}

function ModifierEditor({ id, items, initial, refresh }: {
  id: string; items: AdminInventoryItem[]; initial: IngredientLine[]; refresh: () => void;
}) {
  const [lines, setLines] = useState(() => draftLines(initial));
  const [error, setError] = useState("");
  const mutation = useAdminMutation(paths.mappings, inventoryMappingSchema, { onSuccess: refresh });
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await mutation.submit({ action: "modifier", id, lines: encodeIngredients(lines, items) }, setError);
    } catch (cause) { setError(unitsMessage(cause)); }
  }
  return <form className="space-y-3 py-3" onSubmit={save}>
    <IngredientRows lines={lines} items={items} onChange={setLines} modifier />
    <FormError message={error} />
    <Button disabled={mutation.pending}>Save option ingredients</Button>
  </form>;
}

const syncSchema = z.object({ action: z.literal("syncCostPrices"), confirm: z.literal(true) });
export function RecipesTab({ mappings, report, items, dishId, navigate, refresh }: {
  mappings: InventoryMappings; report: InventoryReport; items: AdminInventoryItem[]; dishId?: string;
  navigate: (tab: string, params?: Record<string, string>) => void; refresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [syncError, setSyncError] = useState("");
  const mutation = useAdminMutation(paths.report, syncSchema, { onSuccess: refresh });
  const dishes = mappings.categories.flatMap((category) => category.dishes);
  const selected = dishes.find(({ id }) => id === dishId) ?? dishes.find(({ isArchived }) => !isArchived) ?? dishes[0];
  const costing = new Map(report.dishes.map((entry) => [entry.id, entry]));
  const optionCapacity = new Map(report.options.map((entry) => [entry.id, entry]));
  const optionLines = new Map(mappings.options.map((entry) => [entry.id, entry.ingredients]));
  const dishLines = new Map(mappings.dishes.map((entry) => [entry.id, entry]));
  const active = activeIngredients(items);
  const changes = report.dishes.flatMap((dish) => [
    { ...dish, label: dish.name },
    ...dish.variants.map((variant) => ({ ...variant, label: `${dish.name} · ${variant.name}` })),
  ]).filter((entry) => !entry.untracked && entry.projectedCostPrice !== entry.currentCostPrice);
  const shown = mappings.categories.map((category) => ({ ...category, dishes: category.dishes
    .filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase())) })).filter((category) => category.dishes.length);
  return <div className="space-y-6">
    <SectionHeading title="Dish recipes" action={<ConfirmAdminAction label="Sync cost prices" title="Sync cost prices?"
      description="Update the tracked dish and size cost prices used by reports and insights."
      confirmLabel="Sync cost prices" destructive={false} pending={mutation.pending} confirmDisabled={!changes.length}
      onConfirm={() => { setSyncError(""); return mutation.submit({ action: "syncCostPrices", confirm: true }, setSyncError); }}>
      {changes.length ? <ul aria-label="Cost prices to change" className="max-h-60 space-y-2 overflow-y-auto rounded-control border border-border p-3 text-sm">
        {changes.map((entry) => <li key={entry.id} className="flex flex-wrap justify-between gap-x-3">
          <span>{entry.label}</span><span className="shrink-0 tabular-nums">
            {entry.currentCostPrice === null ? "—" : money.format(Number(entry.currentCostPrice))} → {money.format(Number(entry.projectedCostPrice))}
          </span>
        </li>)}
      </ul> : <p className="text-sm text-muted-foreground">All tracked cost prices are up to date.</p>}
      <FormError message={syncError} />
    </ConfirmAdminAction>} />
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(13rem,16rem)_minmax(0,1fr)]">
      <Card className="space-y-3 p-3">
        <Field label="Search dishes"><Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
        {shown.length ? <div className="max-h-64 space-y-3 overflow-y-auto pr-1 lg:max-h-144">
          {shown.map((category) => <section key={category.id} className="space-y-1">
            <h3 className="px-2 text-xs font-semibold text-muted-foreground">{category.name}</h3>
            <ul className="grid gap-1">
              {category.dishes.map((dish) => <li key={dish.id}>
                <button type="button" aria-current={dish.id === selected?.id ? "true" : undefined}
                  className={cn("grid min-h-11 w-full gap-1.5 rounded-control border border-transparent px-2 py-2 text-left text-sm hover:bg-muted",
                    dish.id === selected?.id && "border-accent-text bg-warning-subtle")}
                  onClick={() => navigate("recipes", { dish: dish.id })}>
                  <span className="font-semibold">{dish.name}</span>
                  <span className="flex flex-wrap gap-1">
                    {costing.get(dish.id)?.untracked ? <StatusBadge label="No recipe" tone="neutral" /> : <StatusBadge label="Recipe complete" tone="success" />}
                    {dish.stockUnavailable && <StatusBadge label="Out of stock (auto)" tone="danger" />}
                    {!dish.isAvailable && <StatusBadge label="Switched off (manual)" tone="warning" />}
                    {dish.isArchived && <StatusBadge label="Archived" />}
                  </span>
                </button>
              </li>)}
            </ul>
          </section>)}
        </div> : <EmptyState title="No dishes match" description="Change your search or add dishes in Menu." />}
      </Card>
      {selected ? <DishEditor key={selected.id} dish={selected} mapping={dishLines.get(selected.id)} mappings={mappings}
        dishes={dishes} items={items} report={report} refresh={refresh} /> :
        <Card className="p-4"><EmptyState title="No dishes yet" description="Add a dish in Menu to build a recipe." /></Card>}
    </div>
    <div className="space-y-3">
      <SectionHeading title="Extras and options" />
      {mappings.groups.some((group) => group.options.length) ? <div className="grid items-start gap-3 xl:grid-cols-2">
        {mappings.groups.filter((group) => group.options.length).map((group) => <Card key={group.id} className="space-y-2 p-4">
          <h3 className="text-sm font-semibold">{group.name}</h3>
          {group.options.map((option) => {
            const capacity = optionCapacity.get(option.id)?.canMake;
            return <details key={option.id} className="rounded-control border border-border px-3">
              <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
                <span className="mr-2">{option.name}</span>
                <StatusBadge label={capacity == null ? "Untracked" : `Can serve ${capacity}`}
                  tone={capacity == null ? "neutral" : capacity === 0 ? "danger" : "success"} />
                {option.isArchived && <StatusBadge label="Archived" className="ml-1" />}
              </summary>
              <ModifierEditor id={option.id} items={active} initial={optionLines.get(option.id) ?? []} refresh={refresh} />
            </details>;
          })}
        </Card>)}
      </div> : <Card className="p-4"><EmptyState title="No modifier options" description="Add modifier groups and options in Menu." /></Card>}
    </div>
  </div>;
}
