"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { subscribeToTheme } from "@/components/shared/theme-toggle";
import { cn } from "@/lib/utils";

const readTheme = () => document.documentElement.classList.contains("light") ? "light" : "dark";
const serverTheme = () => "dark" as const;

export function Toaster({ className, ...props }: ToasterProps) {
  const pathname = usePathname();
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, serverTheme);
  const paper = pathname.endsWith("/receipt") || pathname === "/admin/tables/print";
  const admin = /^\/admin(?:\/|$)/.test(pathname);

  useLayoutEffect(() => {
    window.dispatchEvent(new Event("restaurant-theme-route"));
  }, [pathname]);

  return <Sonner position="top-center" richColors theme={paper ? "light" : admin ? "dark" : theme}
    className={cn("restaurant-toaster", className)} {...props} />;
}
