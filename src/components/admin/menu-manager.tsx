"use client";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { CategoryEditor, MenuItemEditor } from "@/components/admin/menu-editor";
import { AdminTable } from "@/components/admin/admin-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import type { InventoryOption } from "@/services/inventory-admin.service";
import type { AdminCategory } from "@/services/menu-admin.service";
import { menuMutationSchema } from "@/validations/menu";

export function MenuManager({ categories, inventory }: { categories: AdminCategory[]; inventory: InventoryOption[] }) {
  const editor = useAdminMutation("/api/admin/menu", menuMutationSchema);
  const nextSortOrder = Math.min((categories.at(-1)?.sortOrder ?? 0) + 1, 2147483647);
  const options = categories.map(({ id, name }) => ({ id, name }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <p className="text-sm text-muted-foreground">{categories.length} {categories.length === 1 ? "category" : "categories"}</p>
        <CategoryEditor nextSortOrder={nextSortOrder} {...editor} />
      </div>
      {!categories.length && <EmptyState title="No categories yet" description="Add a category to start building your menu." />}
      {categories.map((category) => (
        <Card key={category.id} aria-label={category.name} className="overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
            <div>
              <h2 className="wrap-break-word text-panel">{category.name}</h2>
              <p className="text-xs text-muted-foreground">Sort order {category.sortOrder}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CategoryEditor category={category} nextSortOrder={nextSortOrder} {...editor} />
              <ConfirmDelete title={`Delete category ${category.name}?`} description="A category can only be deleted when it has no items."
                pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteCategory", id: category.id })} />
              <MenuItemEditor categoryId={category.id} categories={options} inventory={inventory} {...editor} />
            </div>
          </header>
          {category.items.length ? (
            <AdminTable aria-label={`${category.name} dishes`}>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Availability</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {category.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="min-w-52">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="break-words font-medium">{item.name}</span>
                        {item.isVeg && <StatusBadge label="Vegetarian" tone="success" />}
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                    </TableCell>
                    <TableCell><Price amount={Number(item.price)} /></TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Switch aria-label={`${item.name} availability`} checked={item.isAvailable || item.stockUnavailable} disabled={editor.pending}
                          className="h-9 before:inset-y-1.5"
                          onCheckedChange={(isAvailable) => void editor.submit({ action: "setAvailability", id: item.id, isAvailable })} />
                        <StatusBadge label={item.stockUnavailable ? "Out of stock" : item.isAvailable ? "Available" : "Unavailable"}
                          tone={item.stockUnavailable ? "danger" : item.isAvailable ? "success" : "neutral"} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <MenuItemEditor item={item} categoryId={category.id} categories={options} inventory={inventory} {...editor} />
                        <ConfirmDelete title={`Delete item ${item.name}?`} description="This removes the item from your menu."
                          pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteItem", id: item.id })} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </AdminTable>
          ) : <div className="p-3"><EmptyState title="No dishes in this category" description="Add an item to start filling this section of the menu." /></div>}
        </Card>
      ))}
    </div>
  );
}
