"use client";

import { Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { ConfirmArchive } from "@/components/admin/confirm-archive";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { CategoryEditor, DishImageEditor, MenuItemEditor, type EditorProps } from "@/components/admin/menu-editor";
import { ArchivedModifiers, ItemChoicesEditor, ModifierGroupsManager } from "@/components/admin/menu-choices-editor";
import { MenuListTable } from "@/components/admin/menu-list-table";
import { DishImage } from "@/components/customer/dish-image";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { TableCell, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminMutation } from "@/hooks/useAdminMutation";
import type { InventoryOption } from "@/services/inventory-admin.service";
import type { AdminCategory, AdminMenuItem, AdminModifierGroup } from "@/services/menu-admin.service";
import { menuMutationSchema } from "@/validations/menu";

function HistoryNote() {
  return <p className="text-xs text-muted-foreground">Has order history. Archive it instead.</p>;
}

function CategoryDelete({ category, ...editor }: EditorProps & { category: AdminCategory }) {
  if (category.hasOrderHistory) return null;
  const deleteItems = category.items.length > 0;
  return <ConfirmDelete triggerIcon={<Trash2 aria-hidden="true" className="size-3.5" />} label={deleteItems ? "Delete category and its items" : "Delete category"}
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
  return <ConfirmDelete triggerIcon={<Trash2 aria-hidden="true" className="size-3.5" />} label="Delete dish" title={`Delete dish ${item.name}?`}
    description={[
      sizes ? `This also deletes its sizes: ${sizes}.` : "This dish has no sizes.",
      attachments ? `It removes these group attachments from the dish: ${attachments}. The groups remain available for other dishes.`
        : "This dish has no group attachments.",
      item.recipes.length ? "Its recipe entries will also be removed." : "",
      "This cannot be undone.",
    ].filter(Boolean).join(" ")}
    pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteItem", id: item.id })} />;
}

const actionsClass = "flex flex-wrap gap-1.5 md:justify-end [&_button]:min-w-0 [&_button]:px-2 [&_button]:text-xs";

export function MenuManager({ restaurantName, categories, inventory, groups }: {
  restaurantName: string; categories: AdminCategory[]; inventory: InventoryOption[]; groups: AdminModifierGroup[];
}) {
  const editor = useAdminMutation("/api/admin/menu", menuMutationSchema);
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase();
  const matches = (name: string) => name.toLocaleLowerCase().includes(query);
  const nextSortOrder = Math.min((categories.at(-1)?.sortOrder ?? 0) + 1, 2147483647);
  const active = categories.filter(({ isArchived }) => !isArchived);
  const categoryOptions = active.map(({ id, name }) => ({ id, name }));
  const shown = active.filter((category) => matches(category.name) || category.items.some((item) => !item.isArchived && matches(item.name)));
  const archivedCategories = categories.filter((category) => category.isArchived && matches(category.name));
  const archivedItems = categories.flatMap((category) => category.items
    .filter((item) => item.isArchived && (matches(category.name) || matches(item.name)))
    .map((item) => ({ ...item, categoryName: category.name, parentArchived: category.isArchived })));
  const hasArchivedModifiers = groups.some((group) => group.isArchived || group.options.some(({ isArchived }) => isArchived));

  return (
    <Tabs defaultValue="menu">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <TabsList aria-label="Menu management" className="border-b-0 max-sm:[&_button]:px-2 max-sm:[&_button]:text-xs">
          <TabsTrigger value="menu">Menu items</TabsTrigger>
          <TabsTrigger value="groups">Modifier groups</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="relative w-full min-w-0 sm:w-60">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Search dishes and categories" placeholder="Search menu"
              className="pl-9 text-sm" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <CategoryEditor nextSortOrder={nextSortOrder} {...editor} />
          {categoryOptions[0] ? (
            <MenuItemEditor categoryId={categoryOptions[0].id} categories={categoryOptions} inventory={inventory} primaryAction {...editor} />
          ) : <Button disabled><Plus aria-hidden="true" className="size-4" />Add menu item</Button>}
        </div>
      </div>
      <div className="py-4"><AdminPageHeader title="Menu" restaurantName={restaurantName} /></div>
      <TabsContent value="menu" className="mt-0 space-y-4">
        {!shown.length && <EmptyState title={query ? "No dishes or categories match" : "No active categories"}
          description={query ? "Try a different dish or category name." : "Add a category or restore one from the Archived tab."} />}
        {shown.map((category, index) => {
          const items = category.items.filter(({ isArchived }) => !isArchived);
          const visibleItems = matches(category.name) ? items : items.filter((item) => matches(item.name));
          return (
            <Card key={category.id} aria-label={category.name} className="overflow-hidden">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4 sm:px-5">
                <div className="min-w-0 space-y-1">
                  <h2 className="wrap-break-word text-panel">{category.name}</h2>
                  <p className="text-xs text-muted-foreground">Sort order {category.sortOrder} · {items.length} {items.length === 1 ? "active dish" : "active dishes"}</p>
                  {category.hasOrderHistory && <HistoryNote />}
                </div>
                <div className={actionsClass}>
                  <CategoryEditor category={category} nextSortOrder={nextSortOrder} {...editor} />
                  <ConfirmArchive label="Archive category" title={`Archive category ${category.name}?`}
                    description="This hides the category and its dishes from customers." pending={editor.pending}
                    onConfirm={() => editor.submit({ action: "archiveCategory", id: category.id })} />
                  <MenuItemEditor categoryId={category.id} categories={categoryOptions} inventory={inventory} {...editor} />
                </div>
              </header>
              {visibleItems.length ? (
                <MenuListTable view={query} rowOffset={shown.slice(0, index).reduce((count, earlier) => count + earlier.items.filter((item) => !item.isArchived && (matches(earlier.name) || matches(item.name))).length, 0)} label={category.name + " dishes"} columns={["Item", "Price", "Availability", "Actions"]}>
                  {visibleItems.map((item) => {
                    const availableSizes = item.variants.filter(({ isAvailable }) => isAvailable);
                    const sizes = availableSizes.length ? availableSizes : item.variants;
                    const displayPrice = sizes.length ? Math.min(...sizes.map(({ price }) => Number(price))) : Number(item.price);
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="md:min-w-44">
                          <div className="flex items-center gap-3">
                            <DishImage src={item.imageUrl} thumbnail />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="wrap-break-word font-medium">{item.name}</span>
                                <StatusBadge label={item.isVeg ? "Vegetarian" : "Non-vegetarian"} tone={item.isVeg ? "success" : "danger"} />
                                {item.badge && <StatusBadge label={item.badge} tone="info" />}
                              </div>
                              <p className="mt-1 truncate text-xs text-muted-foreground" title={item.description}>{item.description}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="mr-2 text-xs text-muted-foreground md:hidden">Price</span>
                          {sizes.length > 0 && "From "}<Price amount={displayPrice} />
                        </TableCell>
                        <TableCell className="xl:min-w-44">
                          <div className="flex flex-wrap items-center gap-2">
                            <Switch aria-label={item.name + " availability"} checked={item.isAvailable} disabled={editor.pending}
                              className="[--switch-active:var(--success)] [--switch-thumb-active:var(--card)]"
                              onCheckedChange={(isAvailable) => void editor.submit({ action: "setAvailability", id: item.id, isAvailable })} />
                            <StatusBadge label={item.isAvailable ? "Switched on" : "Switched off (manual)"}
                              tone={item.isAvailable ? "success" : "neutral"} />
                            {(item.stockUnavailable || !item.isRecipeTracked) &&
                              <Link className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-ring"
                                href={`/admin/inventory#recipes?dish=${encodeURIComponent(item.id)}`}
                                aria-label={`${item.stockUnavailable ? "Out of stock (auto)" : "No recipe"} · Open recipe for ${item.name}`}>
                                <StatusBadge label={item.stockUnavailable ? "Out of stock (auto)" : "No recipe"}
                                  tone={item.stockUnavailable ? "danger" : "neutral"} />
                              </Link>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className={actionsClass}>
                            <MenuItemEditor item={item} categoryId={category.id} categories={categoryOptions} inventory={inventory} {...editor} />
                            <DishImageEditor item={item} {...editor} />
                            <ItemChoicesEditor item={item} groups={groups} {...editor} />
                            <ConfirmArchive label="Archive dish" title={`Archive dish ${item.name}?`}
                              description="This hides the dish from customers and preserves its choices and order history."
                              pending={editor.pending} onConfirm={() => editor.submit({ action: "archiveItem", id: item.id })} />
                            <ItemDelete item={item} groups={groups} {...editor} />
                          </div>
                          {item.hasOrderHistory && <div className="mt-2 md:text-right"><HistoryNote /></div>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </MenuListTable>
              ) : <div className="p-3"><EmptyState title="No active dishes in this category" description="Add a dish or restore one from Archived." /></div>}
            </Card>
          );
        })}
      </TabsContent>
      <TabsContent value="groups" className="mt-0"><ModifierGroupsManager groups={groups} {...editor} /></TabsContent>
      <TabsContent value="categories" className="mt-0">
        {shown.length ? <Card className="overflow-hidden">
          <MenuListTable view={query} label="Active categories" columns={["Category", "Sort order", "Active dishes", "Actions"]}>
            {shown.map((category) => (
              <TableRow key={category.id}>
                <TableCell className="font-semibold">{category.name}{category.hasOrderHistory && <HistoryNote />}</TableCell>
                <TableCell><span className="mr-2 text-xs text-muted-foreground md:hidden">Sort order</span>{category.sortOrder}</TableCell>
                <TableCell><span className="mr-2 text-xs text-muted-foreground md:hidden">Active dishes</span>{category.items.filter(({ isArchived }) => !isArchived).length}</TableCell>
                <TableCell><div className={actionsClass}>
                  <CategoryEditor category={category} nextSortOrder={nextSortOrder} {...editor} />
                  <ConfirmArchive label="Archive category" title={`Archive category ${category.name}?`}
                    description="This hides the category and its dishes from customers." pending={editor.pending}
                    onConfirm={() => editor.submit({ action: "archiveCategory", id: category.id })} />
                  <CategoryDelete category={category} {...editor} />
                </div></TableCell>
              </TableRow>
            ))}
          </MenuListTable>
        </Card> : <EmptyState title={query ? "No categories match" : "No active categories"} />}
      </TabsContent>
      <TabsContent value="archived" className="mt-0 space-y-4">
        {!archivedCategories.length && !archivedItems.length && !hasArchivedModifiers &&
          <EmptyState title={query ? "No matching archived dishes or categories" : "Nothing archived"}
            description={query ? "Clear your search to view all archived entries." : "Archived categories, dishes, modifier groups and options appear here."} />}
        {archivedCategories.length > 0 && <Card className="overflow-hidden">
          <h2 className="p-4 text-panel">Categories</h2>
          <MenuListTable view={query} label="Archived categories" columns={["Category", "Actions"]}>
            {archivedCategories.map((category) => <TableRow key={category.id}>
              <TableCell>
                <p className="wrap-break-word font-medium">{category.name}</p>
                {category.hasOrderHistory && <HistoryNote />}
              </TableCell>
              <TableCell><div className={actionsClass}>
                <Button type="button" variant="outline" className="h-11" disabled={editor.pending} aria-label={"Restore category " + category.name}
                  onClick={() => void editor.submit({ action: "restoreCategory", id: category.id })}><RotateCcw aria-hidden="true" className="size-3.5" />Restore</Button>
                <CategoryDelete category={category} {...editor} />
              </div></TableCell>
            </TableRow>)}
          </MenuListTable>
        </Card>}
        {archivedItems.length > 0 && <Card className="overflow-hidden">
          <h2 className="p-4 text-panel">Dishes</h2>
          <MenuListTable view={query} label="Archived dishes" columns={["Dish", "Actions"]}>
            {archivedItems.map((item) => <TableRow key={item.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <DishImage src={item.imageUrl} thumbnail />
                  <div className="min-w-0">
                    <p className="wrap-break-word font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.categoryName}{item.parentArchived && " · Restore the category first"}</p>
                    {item.hasOrderHistory && <HistoryNote />}
                  </div>
                </div>
              </TableCell>
              <TableCell><div className={actionsClass}>
                <Button type="button" variant="outline" className="h-11" disabled={editor.pending || item.parentArchived} aria-label={"Restore item " + item.name}
                  onClick={() => void editor.submit({ action: "restoreItem", id: item.id })}><RotateCcw aria-hidden="true" className="size-3.5" />Restore</Button>
                <ItemDelete item={item} groups={groups} {...editor} />
              </div></TableCell>
            </TableRow>)}
          </MenuListTable>
        </Card>}
        <ArchivedModifiers groups={groups} {...editor} />
      </TabsContent>
    </Tabs>
  );
}
