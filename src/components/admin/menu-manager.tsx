"use client";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { CategoryEditor, MenuItemEditor } from "@/components/admin/menu-editor";
import { ItemChoicesEditor, ModifierGroupsManager } from "@/components/admin/menu-choices-editor";
import { AdminTable } from "@/components/admin/admin-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import type { InventoryOption } from "@/services/inventory-admin.service";
import type { AdminCategory, AdminModifierGroup } from "@/services/menu-admin.service";
import { menuMutationSchema } from "@/validations/menu";

export function MenuManager({ categories, inventory, groups }: {
  categories: AdminCategory[]; inventory: InventoryOption[]; groups: AdminModifierGroup[];
}) {
  const editor = useAdminMutation("/api/admin/menu", menuMutationSchema);
  const nextSortOrder = Math.min((categories.at(-1)?.sortOrder ?? 0) + 1, 2147483647);
  const active = categories.filter(({ isArchived }) => !isArchived).map((category) => ({
    ...category, items: category.items.filter(({ isArchived }) => !isArchived),
  }));
  const options = active.map(({ id, name }) => ({ id, name }));
  const archivedCategories = categories.filter(({ isArchived }) => isArchived);
  const archivedItems = categories.flatMap((category) => category.items.filter(({ isArchived }) => isArchived)
    .map((item) => ({ ...item, categoryName: category.name, parentArchived: category.isArchived })));

  return (
    <Tabs defaultValue="menu">
      <TabsList aria-label="Menu management">
        <TabsTrigger value="menu">Menu</TabsTrigger>
        <TabsTrigger value="groups">Modifier groups</TabsTrigger>
        <TabsTrigger value="archived">Archived</TabsTrigger>
      </TabsList>
      <TabsContent value="menu" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <p className="text-sm text-muted-foreground">{active.length} {active.length === 1 ? "category" : "categories"}</p>
          <CategoryEditor nextSortOrder={nextSortOrder} {...editor} />
        </div>
        {!active.length && <EmptyState title="No active categories" description="Add a category or restore one from the Archived tab." />}
        {active.map((category) => (
          <Card key={category.id} aria-label={category.name} className="overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
              <div>
                <h2 className="wrap-break-word text-panel">{category.name}</h2>
                <p className="text-xs text-muted-foreground">Sort order {category.sortOrder}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <CategoryEditor category={category} nextSortOrder={nextSortOrder} {...editor} />
                <ConfirmDelete action={category.hasOrderHistory ? "Archive" : "Delete"}
                  title={`${category.hasOrderHistory ? "Archive" : "Delete"} category ${category.name}?`}
                  description={category.hasOrderHistory ? "This hides the category and its dishes from customers. You can restore it from Archived." : "A category can only be deleted when it has no items."}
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
                          {item.badge && <StatusBadge label={item.badge} tone="info" />}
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
                        <div className="flex flex-wrap justify-end gap-2">
                          <MenuItemEditor item={item} categoryId={category.id} categories={options} inventory={inventory} {...editor} />
                          <ItemChoicesEditor item={item} groups={groups} {...editor} />
                          <ConfirmDelete action={item.hasOrderHistory ? "Archive" : "Delete"}
                            title={`${item.hasOrderHistory ? "Archive" : "Delete"} item ${item.name}?`}
                            description={item.hasOrderHistory ? "This hides the item from customers and preserves its order history. You can restore it from Archived." : "This removes the item from your menu."}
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
      </TabsContent>
      <TabsContent value="groups"><ModifierGroupsManager groups={groups} {...editor} /></TabsContent>
      <TabsContent value="archived" className="space-y-4">
        {!archivedCategories.length && !archivedItems.length && <EmptyState title="Nothing archived" description="Archived categories and items will appear here." />}
        {archivedCategories.length > 0 && <Card className="space-y-3 p-4">
          <h2 className="text-panel">Categories</h2>
          <ul className="divide-y divide-border">
            {archivedCategories.map(({ id, name }) => <li key={id} className="flex items-center justify-between gap-3 py-2">
              <span className="wrap-break-word font-medium">{name}</span>
              <Button type="button" variant="outline" className="h-9" disabled={editor.pending} aria-label={`Restore category ${name}`}
                onClick={() => void editor.submit({ action: "restoreCategory", id })}>Restore</Button>
            </li>)}
          </ul>
        </Card>}
        {archivedItems.length > 0 && <Card className="space-y-3 p-4">
          <h2 className="text-panel">Items</h2>
          <ul className="divide-y divide-border">
            {archivedItems.map(({ id, name, categoryName, parentArchived }) => <li key={id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="wrap-break-word font-medium">{name}</p>
                <p className="text-sm text-muted-foreground">{categoryName}{parentArchived && " · Restore the category first"}</p>
              </div>
              <Button type="button" variant="outline" className="h-9" disabled={editor.pending || parentArchived} aria-label={`Restore item ${name}`}
                onClick={() => void editor.submit({ action: "restoreItem", id })}>Restore</Button>
            </li>)}
          </ul>
        </Card>}
      </TabsContent>
    </Tabs>
  );
}
