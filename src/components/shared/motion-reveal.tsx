"use client";

import * as m from "motion/react-m";
import type { ComponentProps, ReactNode } from "react";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { distance, duration, easeOut, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function Reveal({ className, children, index = 0 }: {
  className?: string; children: ReactNode; index?: number;
}) {
  const safe = useMotionSafe();
  const delay = index < stagger.limit ? index * stagger.interval / 1000 : 0;
  return <m.div className={className} initial={false}
    whileInView={safe && index < stagger.limit ? {
      y: [distance.small, 0],
      opacity: [0.8, 1],
      transition: { duration: duration.fast / 1000, ease: easeOut, delay },
    } : undefined}
    viewport={{ once: true, margin: "0px 0px -24px 0px" }}>{children}</m.div>;
}

export function Stagger({ children, className, ordered }: {
  children: ReactNode; className?: string; ordered?: boolean;
}) {
  const List = ordered ? "ol" : "ul";
  return <List role="list" className={className}>{children}</List>;
}

export function StaggerItem({ index, children, className }: {
  index: number; children: ReactNode; className?: string;
}) {
  return <li className="grid min-w-0"><Reveal index={index} className={className}>{children}</Reveal></li>;
}

export function PressScale({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("motion-press-content", className)} {...props} />;
}
