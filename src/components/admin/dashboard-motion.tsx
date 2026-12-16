"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function DashboardAttention({ items, children }: { items: string[]; children: ReactNode }) {
  const signature = JSON.stringify(items);
  const [previous, setPrevious] = useState({ signature, items, version: items.length ? 1 : 0 });
  if (previous.signature !== signature) {
    const added = items.some((item) => !previous.items.includes(item));
    setPrevious({ signature, items, version: previous.version + Number(added) });
  }
  return <div className={cn("grid", previous.version > 0 && (previous.version % 2 ? "admin-attention" : "admin-attention-alternate"))}>
    {children}
  </div>;
}

const tableTones = {
  due: "border-warning/35 bg-warning-subtle",
  active: "border-success/35 bg-success-subtle",
  free: "border-border bg-muted",
};

export function DashboardTableChip({ tone, children }: { tone: keyof typeof tableTones; children: ReactNode }) {
  return <li className="relative isolate rounded-control border border-transparent px-1.5 py-2 text-center">
    {Object.entries(tableTones).map(([status, classes]) =>
      <span key={status} aria-hidden="true" className={cn("admin-colour-layer pointer-events-none absolute -inset-px -z-10 rounded-control border",
        classes, status !== tone && "opacity-0")} />)}
    {children}
  </li>;
}
