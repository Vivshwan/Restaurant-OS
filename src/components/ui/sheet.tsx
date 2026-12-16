"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ComponentProps } from "react";
import { dialogCloseClass, dialogOverlayClass } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

const sides = {
  right: "inset-y-0 right-0 w-full max-w-md border-l sm:rounded-l-overlay",
  left: "inset-y-0 left-0 w-full max-w-md border-r sm:rounded-r-overlay",
  bottom: "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-overlay border-t",
};

export function SheetContent({ side = "right", motionOverlay = false, className, children, ...props }:
  ComponentProps<typeof DialogPrimitive.Content> & { side?: keyof typeof sides; motionOverlay?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={cn(dialogOverlayClass, motionOverlay && "motion-drawer-overlay")} />
      <DialogPrimitive.Content
        data-sheet-side={side}
        className={cn("admin-sheet fixed z-50 flex flex-col overflow-y-auto border-border bg-card text-foreground shadow-overlay", sides[side], className)}
        {...props}
      >
        {children}
        <SheetClose className={dialogCloseClass} aria-label="Close">
          <X aria-hidden="true" className="size-5" />
        </SheetClose>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function SheetHeader({ className, ...props }: ComponentProps<"header">) {
  return <header className={cn("space-y-1 border-b border-border py-4 pr-16 pl-5", className)} {...props} />;
}

export function SheetTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("text-panel", className)} {...props} />;
}

export function SheetDescription({ className, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("max-w-copy text-sm text-muted-foreground", className)} {...props} />;
}

export function SheetFooter({ className, ...props }: ComponentProps<"footer">) {
  return <footer className={cn("mt-auto border-t border-border p-5", className)} {...props} />;
}
