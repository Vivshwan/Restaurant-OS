"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import { useState, type ReactNode, type Ref } from "react";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { distance, duration, easeIn, easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function PresenceList({ children }: { children: ReactNode }) {
  const safe = useMotionSafe();
  return <AnimatePresence initial={false} propagate mode={safe ? "popLayout" : "sync"}>{children}</AnimatePresence>;
}

export function PresenceItem({ children, enabled = true, enter = false, className, ref }: {
  children: ReactNode; enabled?: boolean; enter?: boolean; className?: string; ref?: Ref<HTMLLIElement>;
}) {
  const safe = useMotionSafe() && enabled;
  const present = useIsPresent();
  return <m.li ref={ref} className={className} inert={!present} aria-hidden={!present || undefined}
    layout={safe && "position"} initial={safe && enter ? { opacity: 0.8, y: distance.small } : false}
    animate={safe ? { opacity: 1, y: 0 } : undefined}
    exit={safe ? { opacity: 0, y: -distance.small, transition: { duration: duration.fast / 1000, ease: easeIn } } : undefined}
    transition={{ duration: duration.base / 1000, ease: easeOut }}>{children}</m.li>;
}

export function QuantityValue({ value }: { value: number }) {
  const [previous, setPrevious] = useState(value);
  const [direction, setDirection] = useState(0);
  if (previous !== value) {
    setPrevious(value);
    setDirection(value > previous ? 1 : -1);
  }
  return <span className="inline-block overflow-hidden align-middle">
    <span key={value} className={cn("inline-block", direction > 0 && "motion-count-up", direction < 0 && "motion-count-down")}>{value}</span>
  </span>;
}
