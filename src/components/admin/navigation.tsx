"use client";

import {
  Armchair, ClipboardList, LayoutDashboard, Lightbulb, MessageSquare, Package, ScrollText, Utensils,
} from "lucide-react";
import Link from "next/link";
import * as m from "motion/react-m";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { adminSections } from "@/lib/admin-sections";
import { adminMotion, easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";

const icons = {
  dashboard: LayoutDashboard,
  orders: ClipboardList,
  tables: Armchair,
  menu: Utensils,
  inventory: Package,
  reports: ScrollText,
  insights: Lightbulb,
  feedback: MessageSquare,
};

export function AdminNavigation({ expanded, lowStock, activeOrders, onNavigate }: {
  expanded: boolean | null; lowStock: number; activeOrders?: number; onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const safe = useMotionSafe();
  const [badge, setBadge] = useState({ value: activeOrders, changed: false });
  if (badge.value !== activeOrders) setBadge({ value: activeOrders, changed: badge.value !== undefined });
  const labelClass = expanded === null ? "sr-only xl:not-sr-only" : !expanded ? "sr-only" : undefined;
  return (
    <nav aria-label="Admin navigation">
      <ul className="grid gap-1">
        {Object.entries(adminSections).map(([segment, label]) => {
          const href = `/admin/${segment}`;
          const active = pathname === href || pathname.startsWith(`${href}/`);
          const stockHash = lowStock > 0 ? "#stock?status=attention" : "#stock";
          const Icon = icons[segment as keyof typeof icons];
          return (
            <li key={href}>
              <Link href={segment === "inventory" ? `${href}${stockHash}` : href}
                onClick={(event) => {
                  if (segment === "inventory" && active && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                    event.preventDefault();
                    window.location.hash = stockHash;
                  }
                  onNavigate?.();
                }} title={label} aria-current={active ? "page" : undefined} className={cn(
                "relative isolate flex min-h-11 items-center gap-2.5 rounded-control border border-transparent px-3 text-sm font-medium",
                active ? "font-semibold text-admin-active" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}>
                {active && <m.span aria-hidden="true" layoutId={safe ? "active-admin-link" : undefined}
                  initial={false} transition={{ duration: adminMotion.standard / 1000, ease: easeOut }}
                  className="pointer-events-none absolute -inset-px -z-10 rounded-control border border-admin-active bg-warning-subtle shadow-[inset_0_0_12px_var(--glow-soft)]" />}
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className={labelClass}>{label}</span>
                {segment === "orders" && activeOrders !== undefined && (
                  <span className={cn("ml-auto rounded-full bg-warning-subtle px-1.5 text-xs font-semibold text-warning tabular-nums",
                    expanded === null ? "absolute right-0 top-0 xl:static" : !expanded && "absolute right-0 top-0")}>
                    <span key={activeOrders} className={cn("inline-block", badge.changed && "admin-badge-bump")}>{activeOrders}</span>
                    <span className="sr-only"> active orders</span>
                  </span>
                )}
                {segment === "inventory" && lowStock > 0 && (
                  <span className={cn("ml-auto rounded-full bg-warning-subtle px-1.5 text-xs font-semibold text-warning tabular-nums",
                    expanded === null ? "absolute right-0 top-0 xl:static" : !expanded && "absolute right-0 top-0")}>
                    {lowStock}<span className="sr-only"> low or out of stock</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
