"use client";

import { useState } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function ConfirmDelete({ title, description, pending, onConfirm, action = "Delete" }: {
  title: string;
  description: string;
  pending: boolean;
  onConfirm: () => Promise<boolean>;
  action?: "Delete" | "Archive";
}) {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className="h-9 text-destructive" disabled={pending} aria-label={title}>{action}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle className="pr-6 text-lg font-semibold">{title}</AlertDialogTitle>
        <AlertDialogDescription className="text-sm text-muted-foreground">{description}</AlertDialogDescription>
        <div className="flex justify-end gap-2">
          <AlertDialogCancel asChild><Button type="button" variant="outline" disabled={pending}>Cancel</Button></AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={pending}
            onClick={async () => { if (await onConfirm()) setOpen(false); }}
          >
            {pending ? "Saving…" : action}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
