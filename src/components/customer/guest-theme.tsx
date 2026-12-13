import type { ComponentProps } from "react";
import { guestColors } from "@/config/brand";
import { cn } from "@/lib/utils";

export function GuestTheme({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("guest-theme bg-background text-foreground", className)} style={guestColors} {...props} />;
}
