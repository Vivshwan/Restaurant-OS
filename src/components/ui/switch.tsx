"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root className={cn("admin-switch relative isolate inline-flex size-11 shrink-0 items-center rounded-control before:absolute before:inset-x-0 before:inset-y-[10px] before:-z-10 before:rounded-full before:bg-control-border disabled:opacity-60", className)} {...props}>
      <span aria-hidden="true" className="admin-switch-track pointer-events-none absolute inset-x-0 inset-y-[10px] -z-10 rounded-full bg-primary opacity-0" />
      <SwitchPrimitive.Thumb className="admin-switch-thumb relative ml-0.5 block size-5 rounded-full bg-card data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  );
}
