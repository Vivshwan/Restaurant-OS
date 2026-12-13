"use client";

import { usePathname } from "next/navigation";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { guestColors } from "@/config/brand";
import { cn } from "@/lib/utils";

export function Toaster({ className, style, ...props }: ToasterProps) {
  const pathname = usePathname();
  const isTableMenu = /^\/r\/[^/]+\/table\/[^/]+\/?$/.test(pathname);

  return <Sonner position="top-center" richColors className={cn("restaurant-toaster", className)}
    style={isTableMenu ? { ...guestColors, ...style } : style} {...props} />;
}
