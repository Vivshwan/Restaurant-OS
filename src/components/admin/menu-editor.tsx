"use client";

import { ImagePlus, Pencil, Plus } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MenuRecipeFields } from "@/components/admin/menu-recipe-fields";
import { FormError } from "@/components/admin/form-error";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AdminMutationSubmit } from "@/hooks/useAdminMutation";
import { dishImageFileTypes, dishImagePath, dishImageUploadLimit } from "@/lib/dish-image";
import type { InventoryOption } from "@/services/inventory-admin.service";
import type { AdminCategory, AdminMenuItem } from "@/services/menu-admin.service";

export type EditorProps = { pending: boolean; submit: AdminMutationSubmit };

export function EditorButtons({ pending, disabled, label = "Save changes" }: { pending: boolean; disabled?: boolean; label?: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
      <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>Cancel</Button></DialogClose>
      <Button type="submit" disabled={pending || disabled}>{pending ? "Saving…" : label}</Button>
    </div>
  );
}

export function CategoryEditor({ category, nextSortOrder, pending, submit }: EditorProps & {
  category?: AdminCategory;
  nextSortOrder: number;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const data = { name: form.get("name"), sortOrder: Number(form.get("sortOrder")) };
    const saved = await submit(category
      ? { action: "updateCategory", id: category.id, category: data }
      : { action: "createCategory", category: data }, setError);
    if (saved) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (value) setError(null); setOpen(value); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" disabled={pending}
          className={category ? "h-11" : undefined} aria-label={category ? `Edit category ${category.name}` : undefined}>
          {category ? <Pencil aria-hidden="true" className="size-3.5" /> : <Plus aria-hidden="true" className="size-4" />}
          {category ? "Edit category" : "Add category"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-lg font-semibold">{category ? "Edit category" : "Add category"}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Categories with lower sort orders appear first.</DialogDescription>
        </div>
        <form className="space-y-4" onSubmit={save}>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input id={`${id}-name`} name="name" required maxLength={100} defaultValue={category?.name} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-sort`}>Sort order</Label>
            <Input id={`${id}-sort`} name="sortOrder" type="number" required step={1} defaultValue={category?.sortOrder ?? nextSortOrder} />
          </div>
          <FormError message={error} />
          <EditorButtons pending={pending} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

type CategoryOption = Pick<AdminCategory, "id" | "name">;

export function DishImageEditor({ item, pending, submit }: EditorProps & {
  item: Pick<AdminMenuItem, "id" | "name" | "imageUrl">;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ file: File; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const savedUpload = item.imageUrl?.startsWith(dishImagePath);
  const [link, setLink] = useState(savedUpload ? "" : item.imageUrl ?? "");
  const router = useRouter();
  const id = useId();
  const action = item.imageUrl ? "Edit image" : "Add image";
  const busy = pending || uploading;
  const preview = selection?.preview ?? item.imageUrl;

  useEffect(() => () => { if (selection) URL.revokeObjectURL(selection.preview); }, [selection]);

  async function saveLink(imageUrl: string) {
    if (await submit({ action: "setItemImage", id: item.id, imageUrl }, setError)) setOpen(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!selection) {
      if (!savedUpload || link.trim()) await saveLink(link);
      return;
    }
    setUploading(true);
    try {
      const response = await fetch(`${dishImagePath}${encodeURIComponent(item.id)}`, { method: "POST", body: selection.file });
      const result = await response.json() as { success: true; data: { message: string } } | { success: false; error: string };
      if (!result.success) throw new Error(result.error);
      if (!response.ok) throw new Error("Could not upload the photo. Try again.");
      toast.success(result.data.message);
      setOpen(false);
      setSelection(null);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error && !(cause instanceof SyntaxError) ? cause.message : "Could not upload the photo. Try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (busy) return;
      setError(null);
      setSelection(null);
      setLink(savedUpload ? "" : item.imageUrl ?? "");
      setOpen(value);
    }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11" disabled={pending} aria-label={`${action} for ${item.name}`}>
          <ImagePlus aria-hidden="true" className="size-3.5" />{action}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="pr-6 text-lg font-semibold">{action} for {item.name}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          Choose a photo from your computer or paste a public image link.
        </DialogDescription>
        <form className="space-y-4" onSubmit={save}>
          {preview && <Image src={preview} alt={`Photo of ${item.name}`} width={128} height={128}
            unoptimized referrerPolicy="no-referrer" className="size-32 rounded-control bg-muted object-cover" />}
          <div className="grid gap-2">
            <Label htmlFor={`${id}-file`}>Upload from computer</Label>
            <Input id={`${id}-file`} type="file" className="h-12 pl-0 text-sm" accept={dishImageFileTypes} disabled={busy} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              setError(null);
              if (file && file.size > dishImageUploadLimit) {
                event.currentTarget.value = "";
                setSelection(null);
                setError("Choose an image no larger than 4 MB.");
                return;
              }
              setSelection(file ? { file, preview: URL.createObjectURL(file) } : null);
            }} />
            <p className="text-sm text-muted-foreground">JPG, PNG or WebP, up to 4 MB.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={id}>Image URL</Label>
            <Input id={id} type="url" maxLength={2048} value={link} placeholder="https://…"
              disabled={busy || Boolean(selection)} onChange={(event) => setLink(event.target.value)} />
          </div>
          <FormError message={error} />
          {item.imageUrl && <Button type="button" variant="outline" disabled={busy} onClick={() => {
            setError(null);
            void saveLink("");
          }}>Remove photo</Button>}
          <EditorButtons pending={busy} disabled={savedUpload && !selection && !link.trim()} label={selection ? "Upload photo" : "Save changes"} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MenuItemEditor({ item, categoryId, categories, inventory, pending, submit, primaryAction = false }: EditorProps & {
  item?: AdminMenuItem;
  categoryId: string;
  categories: CategoryOption[];
  inventory: InventoryOption[];
  primaryAction?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const quantities = form.getAll("quantityRequired");
    const data = {
      name: form.get("name"), description: form.get("description"), categoryId: form.get("categoryId"),
      price: form.get("price"), costPrice: form.get("costPrice"), imageUrl: form.get("imageUrl") ?? undefined, badge: form.get("badge"),
      isVeg: form.has("isVeg"), isAvailable: form.has("isAvailable"),
      recipes: form.getAll("ingredientId").map((inventoryItemId, index) => ({ inventoryItemId, quantityRequired: quantities[index] })),
    };
    const saved = await submit(item ? { action: "updateItem", id: item.id, item: data } : { action: "createItem", item: data }, setError);
    if (saved) setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (value) setError(null); setOpen(value); }}>
      <DialogTrigger asChild>
        <Button type="button" variant={primaryAction ? "default" : "outline"} className={primaryAction ? undefined : "h-11"}
          disabled={pending} aria-label={item ? `Edit item ${item.name}` : undefined}>
          {item ? <Pencil aria-hidden="true" className="size-3.5" /> : <Plus aria-hidden="true" className="size-4" />}
          {item ? "Edit" : primaryAction ? "Add menu item" : "Add item"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <div className="space-y-1 pr-6">
          <DialogTitle className="text-lg font-semibold">{item ? "Edit menu item" : "Add menu item"}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Enter the item details and its price in INR.</DialogDescription>
        </div>
        <form className="space-y-4" onSubmit={save}>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-name`}>Name</Label>
            <Input id={`${id}-name`} name="name" required maxLength={120} defaultValue={item?.name} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-description`}>Description</Label>
            <textarea id={`${id}-description`} name="description" rows={3} required maxLength={1000} defaultValue={item?.description}
              className="w-full rounded-control border border-control-border bg-card px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-price`}>{item?.variants.some(({ isDefault }) => isDefault) ? "Default size price" : "Price"}</Label>
              <Input id={`${id}-price`} name="price" inputMode="decimal" required defaultValue={item?.price}
                readOnly={item?.variants.some(({ isDefault }) => isDefault)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${id}-cost`}>Cost price (optional)</Label>
              <Input id={`${id}-cost`} name="costPrice" inputMode="decimal" defaultValue={item?.costPrice ?? ""} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-category`}>Category</Label>
            <Select name="categoryId" required defaultValue={item?.categoryId ?? categoryId}>
              <SelectTrigger id={`${id}-category`}><SelectValue /></SelectTrigger>
              <SelectContent>{categories.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-badge`}>Badge (optional)</Label>
            <Input id={`${id}-badge`} name="badge" maxLength={40} defaultValue={item?.badge ?? ""} />
          </div>
          <div className="grid gap-2">
            {item?.imageUrl?.startsWith(dishImagePath)
              ? <p className="text-sm text-muted-foreground">A photo is uploaded. Use Edit image to replace or remove it.</p>
              : <>
                <Label htmlFor={`${id}-image`}>Image URL (optional)</Label>
                <Input id={`${id}-image`} name="imageUrl" type="url" maxLength={2048} defaultValue={item?.imageUrl ?? ""} />
              </>}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            <div className="flex items-center gap-2">
              <Switch id={`${id}-veg`} name="isVeg" defaultChecked={item?.isVeg ?? false} />
              <Label htmlFor={`${id}-veg`}>Vegetarian</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id={`${id}-available`} name="isAvailable" defaultChecked={item?.isAvailable ?? true} />
              <Label htmlFor={`${id}-available`}>Available</Label>
            </div>
          </div>
          {item?.stockUnavailable && <p className="text-sm text-muted-foreground">Ordering resumes when all ingredients are in stock if availability is enabled.</p>}
          <MenuRecipeFields inventory={inventory} recipes={item?.recipes ?? []} />
          <FormError message={error} />
          <EditorButtons pending={pending} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
