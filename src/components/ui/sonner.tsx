"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import { cn } from "@/lib/utils";

export function Toaster({ className, ...props }: ToasterProps) {
  return <Sonner position="top-center" richColors className={cn("restaurant-toaster", className)} {...props} />;
}
