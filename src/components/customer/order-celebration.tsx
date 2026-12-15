"use client";

import { useEffect, useRef } from "react";
import { useMotionSafe } from "@/components/shared/use-motion-safe";

export function OrderCelebration({ orderId }: { orderId: string }) {
  const safe = useMotionSafe();
  const host = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!safe) return;
    const container = host.current;
    const key = `restaurant-os:order-celebration:${orderId}`;
    let active = true;
    let clean: (() => void) | undefined;
    void import("./order-confetti").then(({ burst }) => {
      if (!active || !container) return;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "played");
      } catch {
        // The mounted instance still limits playback when storage is unavailable.
      }
      clean = burst(container);
    }).catch(() => {});
    return () => {
      active = false;
      clean?.();
    };
  }, [orderId, safe]);

  return <span ref={host} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
