import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn("h-11 w-full min-w-0 rounded-control border border-control-border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground aria-invalid:border-destructive disabled:bg-muted", className)}
      {...props}
    />
  );
}
