"use client";

import { useState } from "react";
import { Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ConfirmArchive({ title, description, label, pending, onConfirm }: {
  title: string;
  description: string;
  label: string;
  pending: boolean;
  onConfirm: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-11" disabled={pending} aria-label={title}><Archive aria-hidden="true" className="size-3.5" />{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="pr-6 text-lg font-semibold">{title}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">{description} You can restore it from Archived.</DialogDescription>
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button type="button" variant="outline" disabled={pending}>Cancel</Button></DialogClose>
          <Button type="button" disabled={pending} onClick={async () => { if (await onConfirm()) setOpen(false); }}>
            {pending ? "Archiving…" : label}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
