"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root className={cn("relative isolate inline-flex size-11 shrink-0 items-center rounded-control before:absolute before:inset-x-0 before:inset-y-[10px] before:-z-10 before:rounded-full before:bg-control-border disabled:opacity-60 data-[state=checked]:before:bg-primary", className)} {...props}>
      <SwitchPrimitive.Thumb className="ml-0.5 block size-5 rounded-full bg-card motion-safe:transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-primary-foreground" />
    </SwitchPrimitive.Root>
  );
}
