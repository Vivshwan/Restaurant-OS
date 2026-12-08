"use client";

import { ConfirmArchive } from "@/components/admin/confirm-archive";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { CategoryEditor, DishImageEditor, MenuItemEditor, type EditorProps } from "@/components/admin/menu-editor";
import { ArchivedModifiers, ItemChoicesEditor, ModifierGroupsManager } from "@/components/admin/menu-choices-editor";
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
import type { AdminCategory, AdminMenuItem, AdminModifierGroup } from "@/services/menu-admin.service";
import { menuMutationSchema } from "@/validations/menu";

function HistoryNote() {
  return <p className="text-sm text-muted-foreground">Has order history. Archive it instead.</p>;
}

function CategoryDelete({ category, ...editor }: EditorProps & { category: AdminCategory }) {
  if (category.hasOrderHistory) return null;
  const deleteItems = category.items.length > 0;
  return <ConfirmDelete label={deleteItems ? "Delete category and its items" : "Delete category"}
    title={deleteItems ? `Delete category ${category.name} and its items?` : `Delete category ${category.name}?`}
    description={deleteItems
      ? `This also deletes these dishes, their sizes and recipes, and removes their group attachments: ${category.items.map(({ name }) => name).join(", ")}. This cannot be undone.`
      : "This permanently removes the empty category. This cannot be undone."}
    pending={editor.pending} onConfirm={() => editor.submit({
      action: "deleteCategory", id: category.id,
      itemIds: deleteItems ? category.items.map(({ id }) => id) : undefined,
    })} />;
}

function ItemDelete({ item, groups, ...editor }: EditorProps & { item: AdminMenuItem; groups: AdminModifierGroup[] }) {
  if (item.hasOrderHistory) return null;
  const sizes = item.variants.map(({ name }) => name).join(", ");
  const attachments = groups.filter(({ id }) => item.groupIds.includes(id)).map(({ name }) => name).join(", ");
  return <ConfirmDelete label="Delete dish" title={`Delete dish ${item.name}?`}
    description={[
      sizes ? `This also deletes its sizes: ${sizes}.` : "This dish has no sizes.",
      attachments ? `It removes these group attachments from the dish: ${attachments}. The groups remain available for other dishes.`
        : "This dish has no group attachments.",
      item.recipes.length ? "Its recipe entries will also be removed." : "",
      "This cannot be undone.",
    ].filter(Boolean).join(" ")}
    pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteItem", id: item.id })} />;
}

export function MenuManager({ categories, inventory, groups }: {
  categories: AdminCategory[]; inventory: InventoryOption[]; groups: AdminModifierGroup[];
}) {
  const editor = useAdminMutation("/api/admin/menu", menuMutationSchema);
  const nextSortOrder = Math.min((categories.at(-1)?.sortOrder ?? 0) + 1, 2147483647);
  const active = categories.filter(({ isArchived }) => !isArchived);
  const options = active.map(({ id, name }) => ({ id, name }));
  const archivedCategories = categories.filter(({ isArchived }) => isArchived);
  const archivedItems = categories.flatMap((category) => category.items.filter(({ isArchived }) => isArchived)
    .map((item) => ({ ...item, categoryName: category.name, parentArchived: category.isArchived })));
  const hasArchivedModifiers = groups.some((group) => group.isArchived || group.options.some(({ isArchived }) => isArchived));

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
        {active.map((category) => {
          const items = category.items.filter(({ isArchived }) => !isArchived);
          return (
            <Card key={category.id} aria-label={category.name} className="overflow-hidden">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:px-5">
                <div>
                  <h2 className="wrap-break-word text-panel">{category.name}</h2>
                  <p className="text-xs text-muted-foreground">Sort order {category.sortOrder}</p>
                  {category.hasOrderHistory && <HistoryNote />}
                </div>
                <div className="flex flex-wrap gap-2">
                  <CategoryEditor category={category} nextSortOrder={nextSortOrder} {...editor} />
                  <ConfirmArchive label="Archive category" title={`Archive category ${category.name}?`}
                    description="This hides the category and its dishes from customers."
                    pending={editor.pending} onConfirm={() => editor.submit({ action: "archiveCategory", id: category.id })} />
                  <CategoryDelete category={category} {...editor} />
                  <MenuItemEditor categoryId={category.id} categories={options} inventory={inventory} {...editor} />
                </div>
              </header>
              {items.length ? (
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
                    {items.map((item) => (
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
                            <DishImageEditor item={item} {...editor} />
                            <ItemChoicesEditor item={item} groups={groups} {...editor} />
                            <ConfirmArchive label="Archive dish" title={`Archive dish ${item.name}?`}
                              description="This hides the dish from customers and preserves its choices and order history."
                              pending={editor.pending} onConfirm={() => editor.submit({ action: "archiveItem", id: item.id })} />
                            <ItemDelete item={item} groups={groups} {...editor} />
                          </div>
                          {item.hasOrderHistory && <div className="mt-2 text-right"><HistoryNote /></div>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </AdminTable>
              ) : <div className="p-3"><EmptyState title="No active dishes in this category" description="Add a dish or restore one from Archived." /></div>}
            </Card>
          );
        })}
      </TabsContent>
      <TabsContent value="groups"><ModifierGroupsManager groups={groups} {...editor} /></TabsContent>
      <TabsContent value="archived" className="space-y-4">
        {!archivedCategories.length && !archivedItems.length && !hasArchivedModifiers &&
          <EmptyState title="Nothing archived" description="Archived categories, dishes, modifier groups and options will appear here." />}
        {archivedCategories.length > 0 && <Card className="space-y-3 p-4">
          <h2 className="text-panel">Categories</h2>
          <ul className="divide-y divide-border">
            {archivedCategories.map((category) => <li key={category.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="wrap-break-word font-medium">{category.name}</p>
                {category.hasOrderHistory && <HistoryNote />}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="h-9" disabled={editor.pending} aria-label={`Restore category ${category.name}`}
                  onClick={() => void editor.submit({ action: "restoreCategory", id: category.id })}>Restore</Button>
                <CategoryDelete category={category} {...editor} />
              </div>
            </li>)}
          </ul>
        </Card>}
        {archivedItems.length > 0 && <Card className="space-y-3 p-4">
          <h2 className="text-panel">Items</h2>
          <ul className="divide-y divide-border">
            {archivedItems.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="wrap-break-word font-medium">{item.name}</p>
                <p className="text-sm text-muted-foreground">{item.categoryName}{item.parentArchived && " · Restore the category first"}</p>
                {item.hasOrderHistory && <HistoryNote />}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="h-9" disabled={editor.pending || item.parentArchived} aria-label={`Restore item ${item.name}`}
                  onClick={() => void editor.submit({ action: "restoreItem", id: item.id })}>Restore</Button>
                <ItemDelete item={item} groups={groups} {...editor} />
              </div>
            </li>)}
          </ul>
        </Card>}
        <ArchivedModifiers groups={groups} {...editor} />
      </TabsContent>
    </Tabs>
  );
}
