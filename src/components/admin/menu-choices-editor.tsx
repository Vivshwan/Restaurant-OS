"use client";

import { Settings2 } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ConfirmArchive } from "@/components/admin/confirm-archive";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { FormError } from "@/components/admin/form-error";
import { EditorButtons, type EditorProps } from "@/components/admin/menu-editor";
import { MenuListTable } from "@/components/admin/menu-list-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TableCell, TableRow } from "@/components/ui/table";
import type { AdminMenuItem, AdminModifierGroup } from "@/services/menu-admin.service";
import { modifierLimits } from "@/validations/order";

function ChoiceEditor({ title, trigger, description, pending, submit, mutation, children }: EditorProps & {
  title: string; trigger: string; description: string; mutation: (form: FormData) => unknown; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (await submit(mutation(new FormData(event.currentTarget)), setError)) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (value) setError(null); setOpen(value); }}>
      <DialogTrigger asChild><Button type="button" variant="outline" className="h-11" disabled={pending} aria-label={title}>{trigger}</Button></DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-panel">{title}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>
        </div>
        <form className="space-y-4" onSubmit={save}>
          {children}
          <FormError message={error} />
          <EditorButtons pending={pending} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TextField({ label, name, value, optional, decimal, maxLength }: {
  label: string; name: string; value?: string | null; optional?: boolean; decimal?: boolean; maxLength?: number;
}) {
  return <Label className="grid gap-2">{label}
    <Input name={name} required={!optional} inputMode={decimal ? "decimal" : undefined} maxLength={maxLength} defaultValue={value ?? ""} />
  </Label>;
}

function NumberField({ label, name, value, optional, min }: {
  label: string; name: string; value?: number | null; optional?: boolean; min?: number;
}) {
  return <Label className="grid gap-2">{label}
    <Input name={name} type="number" step={1} min={min} required={!optional} defaultValue={value ?? ""} />
  </Label>;
}

function Toggle({ label, name, checked }: { label: string; name: string; checked?: boolean }) {
  return <Label className="flex items-center gap-2"><Switch name={name} defaultChecked={checked} />{label}</Label>;
}

function VariantEditor({ item, variant, ...editor }: EditorProps & {
  item: AdminMenuItem; variant?: AdminMenuItem["variants"][number];
}) {
  return (
    <ChoiceEditor {...editor} title={variant ? `Edit size ${variant.name}` : `Add size to ${item.name}`}
      trigger={variant ? "Edit" : "Add size"} description="Set the size price in INR and the recipe multiplier used for stock deduction."
      mutation={(form) => ({
        action: "saveVariant", menuItemId: item.id, id: variant?.id,
        variant: {
          name: form.get("name"), price: form.get("price"), costPrice: form.get("costPrice"),
          portionFactor: form.get("portionFactor"), sortOrder: Number(form.get("sortOrder")),
          isDefault: form.has("isDefault"), isAvailable: form.has("isAvailable"),
        },
      })}>
      <TextField name="name" label="Size name" value={variant?.name} maxLength={120} />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="price" label="Price" value={variant?.price ?? item.price} decimal />
        <TextField name="costPrice" label="Cost price (optional)" value={variant?.costPrice} decimal optional />
        <TextField name="portionFactor" label="Portion factor" value={variant?.portionFactor ?? "1"} decimal />
        <NumberField name="sortOrder" label="Sort order" value={variant?.sortOrder ?? (item.variants.at(-1)?.sortOrder ?? -1) + 1} />
      </div>
      <div className="flex flex-wrap gap-4">
        <Toggle name="isDefault" label="Default size" checked={variant?.isDefault ?? item.variants.length === 0} />
        <Toggle name="isAvailable" label="Available" checked={variant?.isAvailable ?? true} />
      </div>
    </ChoiceEditor>
  );
}

function ModifierGroupEditor({ group, ...editor }: EditorProps & { group?: AdminModifierGroup }) {
  const selectionId = useId();
  return (
    <ChoiceEditor {...editor} title={group ? `Edit group ${group.name}` : "Add modifier group"} trigger={group ? "Edit group" : "Add group"}
      description="Set how many options customers can select. Attach the group from a menu item’s Choices dialog."
      mutation={(form) => ({
        action: "saveModifierGroup", id: group?.id,
        group: {
          name: form.get("name"), selectionType: form.get("selectionType"), isRequired: form.has("isRequired"),
          minSelect: Number(form.get("minSelect")), maxSelect: form.get("maxSelect") === "" ? null : Number(form.get("maxSelect")),
          sortOrder: Number(form.get("sortOrder")),
        },
      })}>
      <TextField name="name" label="Group name" value={group?.name} maxLength={120} />
      <div className="grid gap-2">
        <Label htmlFor={selectionId}>Selection type</Label>
        <Select name="selectionType" defaultValue={group?.selectionType ?? "SINGLE"}>
          <SelectTrigger id={selectionId}><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="SINGLE">Single choice</SelectItem><SelectItem value="MULTIPLE">Multiple choices</SelectItem></SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField name="minSelect" label="Minimum selections" value={group?.minSelect ?? 0} min={0} />
        <NumberField name="maxSelect" label="Maximum selections (optional)" value={group?.maxSelect} min={0} optional />
      </div>
      <NumberField name="sortOrder" label="Sort order" value={group?.sortOrder ?? 0} />
      <Toggle name="isRequired" label="Required" checked={group?.isRequired} />
    </ChoiceEditor>
  );
}

function ModifierOptionEditor({ group, option, ...editor }: EditorProps & {
  group: AdminModifierGroup; option?: AdminModifierGroup["options"][number];
}) {
  return (
    <ChoiceEditor {...editor} title={option ? `Edit option ${option.name}` : `Add option to ${group.name}`} trigger={option ? "Edit option" : "Add option"}
      description="Enter a positive, zero or negative adjustment to the item price in INR."
      mutation={(form) => ({
        action: "saveModifierOption", groupId: group.id, id: option?.id,
        option: {
          name: form.get("name"), priceDelta: form.get("priceDelta"), sortOrder: Number(form.get("sortOrder")),
          isVeg: form.has("isVeg"), isAvailable: form.has("isAvailable"),
        },
      })}>
      <TextField name="name" label="Option name" value={option?.name} maxLength={120} />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="priceDelta" label="Price adjustment" value={option?.priceDelta ?? "0"} decimal />
        <NumberField name="sortOrder" label="Sort order" value={option?.sortOrder ?? (group.options.at(-1)?.sortOrder ?? -1) + 1} />
      </div>
      <div className="flex flex-wrap gap-4">
        <Toggle name="isVeg" label="Vegetarian" checked={option?.isVeg ?? true} />
        <Toggle name="isAvailable" label="Available" checked={option?.isAvailable ?? true} />
      </div>
    </ChoiceEditor>
  );
}

export function ModifierGroupsManager({ groups, ...editor }: EditorProps & { groups: AdminModifierGroup[] }) {
  const active = groups.filter(({ isArchived }) => !isArchived);
  return (
    <div className="space-y-4">
      <ModifierGroupEditor {...editor} />
      {!active.length && <EmptyState title="No active modifier groups" description="Add a group or restore one from the Archived tab." />}
      {active.map((group) => {
        const { minimum, maximum } = modifierLimits(group);
        const activeOptions = group.options.filter(({ isArchived }) => !isArchived);
        return (
          <Card key={group.id} className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 p-4">
              <div className="min-w-0">
                <h2 className="wrap-break-word text-panel">{group.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {group.selectionType === "SINGLE" ? "Single choice" : "Multiple choices"} · {minimum ? "Required" : "Optional"}
                  {minimum > 0 && ` · Min ${minimum}`}{Number.isFinite(maximum) && ` · Max ${maximum}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ModifierGroupEditor group={group} {...editor} />
                <ModifierOptionEditor group={group} {...editor} />
                <ConfirmArchive label="Archive group" title={`Archive group ${group.name}?`}
                  description="Customers will no longer see this group. Its options and dish attachments will be kept."
                  pending={editor.pending} onConfirm={() => editor.submit({ action: "archiveModifierGroup", id: group.id })} />
                <DeleteGroup group={group} {...editor} />
              </div>
            </div>
            {activeOptions.length ? (
              <MenuListTable label={group.name + " options"} columns={["Option", "Price adjustment", "Status", "Actions"]}>
                {activeOptions.map((option) => (
                  <TableRow key={option.id}>
                    <TableCell className="wrap-break-word font-medium">{option.name}</TableCell>
                    <TableCell><Price amount={Number(option.priceDelta)} /></TableCell>
                    <TableCell><div className="flex flex-wrap gap-1.5">
                      <StatusBadge label={option.isVeg ? "Vegetarian" : "Non-vegetarian"} tone={option.isVeg ? "success" : "danger"} />
                      {!option.isAvailable && <StatusBadge label="Unavailable" tone="neutral" />}
                    </div></TableCell>
                    <TableCell><div className="flex flex-wrap gap-2 md:justify-end">
                      <ModifierOptionEditor option={option} group={group} {...editor} />
                      <ConfirmArchive label="Archive option" title={`Archive option ${option.name}?`}
                        description={`Customers will no longer be able to choose this option in ${group.name}. Past orders retain their selections.`}
                        pending={editor.pending} onConfirm={() => editor.submit({ action: "archiveModifierOption", groupId: group.id, id: option.id })} />
                      <DeleteOption group={group} option={option} {...editor} />
                    </div></TableCell>
                  </TableRow>
                ))}
              </MenuListTable>
            ) : <p className="px-4 pb-4 text-sm text-muted-foreground">No active options. Add an option or restore one from Archived.</p>}
          </Card>
        );
      })}
    </div>
  );
}

function DeleteGroup({ group, ...editor }: EditorProps & { group: AdminModifierGroup }) {
  const optionNames = group.options.map(({ name }) => name).join(", ");
  const dishes = group.dishes.map(({ name }) => name).join(", ");
  return <ConfirmDelete label="Delete group" title={`Delete group ${group.name}?`}
    description={[
      optionNames ? `This also deletes its options: ${optionNames}.` : "This group has no options.",
      dishes ? `It removes the group from these dishes: ${dishes}.` : "This group is attached to no dishes.",
      "Past orders retain their selections. This cannot be undone.",
    ].join(" ")}
    pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteModifierGroup", id: group.id })} />;
}

function DeleteOption({ group, option, ...editor }: EditorProps & {
  group: AdminModifierGroup; option: AdminModifierGroup["options"][number];
}) {
  return <ConfirmDelete label="Delete option" title={`Delete option ${option.name}?`}
    description={`This permanently removes the option from ${group.name} and all dishes using that group. Past orders retain their selections. This cannot be undone.`}
    pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteModifierOption", groupId: group.id, id: option.id })} />;
}

export function ArchivedModifiers({ groups, ...editor }: EditorProps & { groups: AdminModifierGroup[] }) {
  const archivedGroups = groups.filter(({ isArchived }) => isArchived);
  const archivedOptions = groups.flatMap((group) => group.options.filter(({ isArchived }) => isArchived)
    .map((option) => ({ group, option })));
  return (
    <>
      {archivedGroups.length > 0 && <Card className="overflow-hidden">
        <h2 className="p-4 text-panel">Modifier groups</h2>
        <MenuListTable label="Archived modifier groups" columns={["Group", "Actions"]}>
          {archivedGroups.map((group) => <TableRow key={group.id}>
            <TableCell className="wrap-break-word font-medium">{group.name}</TableCell>
            <TableCell><div className="flex flex-wrap gap-2 md:justify-end">
              <Button type="button" variant="outline" className="h-11" disabled={editor.pending} aria-label={`Restore group ${group.name}`}
                onClick={() => void editor.submit({ action: "restoreModifierGroup", id: group.id })}>Restore</Button>
              <DeleteGroup group={group} {...editor} />
            </div></TableCell>
          </TableRow>)}
        </MenuListTable>
      </Card>}
      {archivedOptions.length > 0 && <Card className="overflow-hidden">
        <h2 className="p-4 text-panel">Modifier options</h2>
        <MenuListTable label="Archived modifier options" columns={["Option", "Actions"]}>
          {archivedOptions.map(({ group, option }) => <TableRow key={option.id}>
            <TableCell>
              <p className="wrap-break-word font-medium">{option.name}</p>
              <p className="text-sm text-muted-foreground">{group.name}{group.isArchived && " · Group is archived"}</p>
            </TableCell>
            <TableCell><div className="flex flex-wrap gap-2 md:justify-end">
              <Button type="button" variant="outline" className="h-11" disabled={editor.pending} aria-label={`Restore option ${option.name}`}
                onClick={() => void editor.submit({ action: "restoreModifierOption", groupId: group.id, id: option.id })}>Restore</Button>
              <DeleteOption group={group} option={option} {...editor} />
            </div></TableCell>
          </TableRow>)}
        </MenuListTable>
      </Card>}
    </>
  );
}

export function ItemChoicesEditor({ item, groups, ...editor }: EditorProps & { item: AdminMenuItem; groups: AdminModifierGroup[] }) {
  const [error, setError] = useState<string | null>(null);
  const activeGroups = groups.filter(({ isArchived }) => !isArchived);
  return (
    <Dialog onOpenChange={(open) => { if (open) setError(null); }}>
      <DialogTrigger asChild><Button type="button" variant="outline" className="h-11" disabled={editor.pending}
        aria-label={`Manage choices for ${item.name}`}><Settings2 aria-hidden="true" className="size-3.5" />Choices</Button></DialogTrigger>
      <DialogContent>
        <DialogTitle className="pr-6 text-panel">Choices for {item.name}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">Manage sizes and the modifier groups customers see when ordering this item.</DialogDescription>
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Sizes</h3><VariantEditor item={item} {...editor} /></div>
          {item.variants.length ? (
            <ul className="divide-y divide-border">
              {item.variants.map((variant) => (
                <li key={variant.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{variant.name}</span><Price amount={Number(variant.price)} />
                    {variant.isDefault && <StatusBadge label="Default" tone="info" />}
                    {!variant.isAvailable && <StatusBadge label="Unavailable" tone="neutral" />}
                  </div>
                  <div className="flex gap-2">
                    <VariantEditor item={item} variant={variant} {...editor} />
                    <ConfirmDelete label="Delete size" title={`Delete size ${variant.name}?`} description="Existing orders retain their saved size. This cannot be undone."
                      pending={editor.pending} onConfirm={() => editor.submit({ action: "deleteVariant", menuItemId: item.id, id: variant.id })} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">This item has no sizes.</p>}
        </section>
        <section className="space-y-2 border-t border-border pt-3">
          <h3 className="font-semibold">Modifier groups</h3>
          {!activeGroups.length && <p className="text-sm text-muted-foreground">Add a modifier group or restore one from Archived.</p>}
          <ul className="divide-y divide-border">
            {activeGroups.map((group) => {
              const attached = item.groupIds.includes(group.id);
              const incompatible = !attached && item.isVeg && group.options.some(({ isVeg }) => !isVeg);
              return <li className="flex items-center justify-between gap-2 py-2" key={group.id}>
                <div className="min-w-0">
                  <p className="wrap-break-word text-sm font-medium">{group.name}</p>
                  {incompatible && <p className="text-xs text-muted-foreground">Contains non-veg options. Vegetarian items cannot use this group.</p>}
                </div>
                <Button type="button" className="h-11" variant="outline" disabled={editor.pending || incompatible}
                  aria-label={`${attached ? "Detach" : "Attach"} ${group.name}`}
                  onClick={() => {
                    setError(null);
                    void editor.submit({
                      action: attached ? "detachModifierGroup" : "attachModifierGroup", menuItemId: item.id, groupId: group.id,
                    }, setError);
                  }}>{attached ? "Detach" : "Attach"}</Button>
              </li>;
            })}
          </ul>
          <FormError message={error} />
        </section>
      </DialogContent>
    </Dialog>
  );
}
