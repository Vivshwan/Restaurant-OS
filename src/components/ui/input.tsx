import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn("h-11 w-full min-w-0 rounded-control border border-control-border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground file:mr-3 file:h-full file:cursor-pointer file:border-0 file:border-r file:border-control-border file:bg-muted file:px-3 file:text-sm file:font-semibold file:text-foreground file:hover:bg-surface-raised aria-invalid:border-destructive disabled:bg-muted", className)}
      {...props}
    />
  );
}
