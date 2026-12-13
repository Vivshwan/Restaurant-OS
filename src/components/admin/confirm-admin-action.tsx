"use client";

import { useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function ConfirmAdminAction({ label, title, description, confirmLabel, pending, onConfirm, destructive, children, confirmDisabled }: {
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  onConfirm: () => Promise<boolean>;
  destructive?: boolean;
  children?: ReactNode;
  confirmDisabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => { if (!pending) setOpen(nextOpen); }}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" className={destructive ? "text-destructive" : undefined} disabled={pending}>
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle className="text-lg font-semibold">{title}</AlertDialogTitle>
        <AlertDialogDescription className="text-sm text-muted-foreground">{description}</AlertDialogDescription>
        {children}
        <div className="flex flex-wrap justify-end gap-2">
          <AlertDialogCancel asChild><Button type="button" variant="outline" disabled={pending}>Go back</Button></AlertDialogCancel>
          <Button type="button" variant={destructive ? "destructive" : "primary"} disabled={pending || confirmDisabled}
            onClick={async () => { if (await onConfirm()) setOpen(false); }}>
            {pending ? "Saving…" : confirmLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
