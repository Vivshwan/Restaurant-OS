"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { InventoryOption } from "@/services/inventory-admin.service";
import type { AdminMenuItem } from "@/services/menu-admin.service";

export function MenuRecipeFields({ inventory, recipes }: { inventory: InventoryOption[]; recipes: AdminMenuItem["recipes"] }) {
  const id = useId();
  const nextKey = useRef(recipes.length);
  const [rows, setRows] = useState(() => recipes.map((recipe, key) => ({ ...recipe, key })));
  const used = new Set(rows.map(({ inventoryItemId }) => inventoryItemId));
  const next = inventory.find(({ id }) => !used.has(id));

  return (
    <fieldset className="space-y-3 border-t border-border pt-2">
      <legend className="pr-2 text-sm font-semibold">Recipe</legend>
      <p className="text-sm text-muted-foreground">
        {inventory.length ? "Enter the quantity of each ingredient used for one portion." : "Add an ingredient in Inventory to build a recipe."}
      </p>
      {rows.map((row, index) => {
        const ingredient = inventory.find(({ id }) => id === row.inventoryItemId);
        return (
          <div key={row.key} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_auto] sm:items-end">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-ingredient-${row.key}`}>Ingredient {index + 1}</Label>
              <select id={`${id}-ingredient-${row.key}`} name="ingredientId" required value={row.inventoryItemId}
                onChange={(event) => setRows((current) => current.map((entry) =>
                  entry.key === row.key ? { ...entry, inventoryItemId: event.target.value } : entry,
                ))}
                className="h-11 min-w-0 w-full rounded-control border border-control-border bg-card px-2 text-sm">
                {inventory.filter(({ id }) => id === row.inventoryItemId || !used.has(id)).map(({ id, name, unit }) => (
                  <option key={id} value={id}>{name} ({unit})</option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-amount-${row.key}`}>Amount per portion</Label>
              <Input id={`${id}-amount-${row.key}`} name="quantityRequired" inputMode="decimal" required
                defaultValue={row.quantityRequired} aria-describedby={ingredient ? `${id}-unit-${row.key}` : undefined} />
              {ingredient && <span id={`${id}-unit-${row.key}`} className="sr-only">Unit: {ingredient.unit}</span>}
            </div>
            <Button type="button" variant="outline" aria-label={`Remove ingredient ${index + 1}`}
              onClick={() => setRows((current) => current.filter(({ key }) => key !== row.key))}>Remove</Button>
          </div>
        );
      })}
      {inventory.length > 0 && (
        <Button type="button" variant="outline" disabled={!next} onClick={() => {
          if (!next) return;
          const key = nextKey.current++;
          setRows((current) => [...current, { key, inventoryItemId: next.id, quantityRequired: "" }]);
        }}>Add ingredient</Button>
      )}
    </fieldset>
  );
}
