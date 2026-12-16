"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import { Children, cloneElement, isValidElement, useState, type ComponentProps, type CSSProperties, type ReactNode, type Ref } from "react";
import { useAdminFirstView } from "@/components/admin/admin-chart-motion";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { adminMotion, easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ListProps = {
  name: string; children: ReactNode; mutable?: boolean; view?: string; offset?: number;
};

export function AdminRows(props: ListProps) {
  return <tbody><AnimatedEntries {...props} element="tr" /></tbody>;
}

export function AdminTableCards({ className, ...props }: ListProps & { className?: string }) {
  return <ul aria-label={props.name} className={className}><AnimatedEntries {...props} element="li" /></ul>;
}

type EntryProps = Pick<ComponentProps<"tr">, "className" | "children" | "style">;

function AnimatedEntries({ name, children, mutable = false, view = "", offset = 0, element }: ListProps & { element: "tr" | "li" }) {
  const firstView = useAdminFirstView(`rows-${name}`);
  const safe = useMotionSafe() && mutable;
  const rows = Children.toArray(children).filter((child) => isValidElement<EntryProps>(child));
  const keys = rows.map((row) => row.key);
  const revision = JSON.stringify(keys);
  const [snapshot, setSnapshot] = useState(() => ({
    revision, view, animateChange: false, keys: new Set(keys), inserted: new Set<string | null>(),
    delays: new Map(firstView ? keys.slice(0, Math.max(0, adminMotion.rowLimit - offset))
      .map((key, index) => [key, (index + offset) * adminMotion.rowDelay]) : []),
  }));
  if (snapshot.revision !== revision || snapshot.view !== view) {
    const sameView = snapshot.view === view;
    setSnapshot({
      revision, view, animateChange: sameView,
      keys: new Set(keys),
      inserted: new Set(sameView ? keys.filter((key) => !snapshot.keys.has(key) || snapshot.inserted.has(key)) : []),
      delays: new Map(keys.flatMap((key) => snapshot.delays.has(key) ? [[key, snapshot.delays.get(key)!] as const] : [])),
    });
  }

  return <AnimatePresence initial={false} mode={safe ? "popLayout" : "sync"} custom={snapshot.animateChange}>
    {rows.map((row) => {
      const delay = snapshot.delays.get(row.key);
      const className = cn(row.props.className, delay !== undefined ? "admin-row-first" : mutable && snapshot.inserted.has(row.key) && "admin-row-insert");
      const style = delay === undefined ? row.props.style : { ...row.props.style, "--admin-row-delay": `${delay}ms` } as CSSProperties;
      if (!mutable) return cloneElement(row, { className, style });
      return <MutableEntry key={row.key} element={element} props={{ ...row.props, className, style }}
        safe={safe} animateChange={snapshot.animateChange} revision={revision} />;
    })}
  </AnimatePresence>;
}

function MutableEntry({ element, props, safe, animateChange, revision, ref }: {
  element: "tr" | "li"; props: EntryProps; safe: boolean; animateChange: boolean; revision: string; ref?: Ref<HTMLTableRowElement | HTMLLIElement>;
}) {
  const present = useIsPresent();
  const motion = {
    layout: safe ? "position" as const : false,
    layoutDependency: revision,
    initial: false as const,
    exit: safe ? "remove" : undefined,
    variants: { remove: (animate: boolean) => animate ? { opacity: 0, y: -adminMotion.distance } : {} },
    transition: { duration: adminMotion.standard / 1000, ease: easeOut, layout: { duration: animateChange ? adminMotion.standard / 1000 : 0 } },
    inert: !present,
    "aria-hidden": !present || undefined,
  };
  if (element === "li") return <m.li {...props} {...motion} ref={ref as Ref<HTMLLIElement>} />;
  return <m.tr {...props} {...motion} ref={ref as Ref<HTMLTableRowElement>} className={cn("border-b border-border last:border-b-0", props.className)} />;
}
