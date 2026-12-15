"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Price } from "@/components/shared/price";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { duration } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function AnimatedNumber({ amount, className }: { amount: number; className?: string }) {
  const safe = useMotionSafe();
  if (!safe) return <Price amount={amount} className={className} />;
  return <TweenedPrice amount={amount} className={className} />;
}

function TweenedPrice({ amount, className }: { amount: number; className?: string }) {
  const [display, setDisplay] = useState(amount);
  const current = useRef(amount);
  useLayoutEffect(() => {
    const from = current.current;
    if (from === amount) return;
    const started = performance.now();
    let frame: number;
    function tick(now: number) {
      const progress = Math.min(1, (now - started) / duration.base);
      const eased = 1 - (1 - progress) ** 3;
      current.current = progress === 1 ? amount : from + (amount - from) * eased;
      const precision = Number.isInteger(from) && Number.isInteger(amount) ? 1 : 100;
      setDisplay(Math.round(current.current * precision) / precision);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount]);

  return (
    <span className={cn("relative inline-block whitespace-nowrap text-right tabular-nums", className)}>
      <span className="sr-only"><Price amount={amount} /></span>
      <span aria-hidden="true" className="invisible"><Price amount={amount} /></span>
      <span aria-hidden="true" className="absolute inset-y-0 right-0"><Price amount={display} /></span>
    </span>
  );
}
