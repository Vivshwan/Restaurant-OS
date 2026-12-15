import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function GuestTheme({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("guest-theme bg-background text-foreground", className)} {...props} />;
}
