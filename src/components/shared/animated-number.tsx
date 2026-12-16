"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Price } from "@/components/shared/price";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { duration } from "@/lib/motion";
import { cn, formatINR } from "@/lib/utils";

export function AnimatedNumber({ amount, className }: { amount: number; className?: string }) {
  const safe = useMotionSafe();
  if (!safe) return <Price amount={amount} className={className} />;
  return <TweenedValue amount={amount} className={className} format="price" safe fromZero={false} milliseconds={duration.base} />;
}

const count = new Intl.NumberFormat("en-IN");
const rating = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });
const change = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 2, signDisplay: "exceptZero" });
type NumberFormat = "count" | "plain" | "rating" | "percent" | "change" | "currency" | "price";

function formatValue(value: number, format: NumberFormat) {
  switch (format) {
    case "plain": return value;
    case "price": return <Price amount={value} />;
    case "currency": return formatINR(value);
    case "rating": return rating.format(value) + " / 5";
    case "percent": return percent.format(value);
    case "change": return change.format(value / 100);
    default: return count.format(value);
  }
}

export function AnimatedValue({ amount, className, format = "count", fromZero = false, milliseconds = duration.base }: {
  amount: number; className?: string; format?: NumberFormat; fromZero?: boolean; milliseconds?: number;
}) {
  const safe = useMotionSafe();
  return <TweenedValue amount={amount} className={className} format={format}
    safe={safe} fromZero={fromZero} milliseconds={milliseconds} />;
}

function TweenedValue({ amount, className, format, safe, fromZero, milliseconds }: {
  amount: number; className?: string; format: NumberFormat; safe: boolean; fromZero: boolean; milliseconds: number;
}) {
  const [display, setDisplay] = useState(fromZero ? 0 : amount);
  const current = useRef(fromZero ? 0 : amount);
  useLayoutEffect(() => {
    if (!safe) {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      current.current = amount;
      const settled = requestAnimationFrame(() => setDisplay(amount));
      return () => cancelAnimationFrame(settled);
    }
    const from = current.current;
    if (from === amount) return;
    const started = performance.now();
    let frame: number;
    function tick(now: number) {
      const progress = Math.min(1, (now - started) / milliseconds);
      const eased = 1 - (1 - progress) ** 3;
      current.current = progress === 1 ? amount : from + (amount - from) * eased;
      const precision = format === "percent" ? 1000
        : format === "count" || format === "plain" || (format === "price" && Number.isInteger(from) && Number.isInteger(amount)) ? 1 : 100;
      setDisplay(Math.round(current.current * precision) / precision);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, format, milliseconds, safe]);

  return (
    <span className={cn("relative inline-block whitespace-nowrap text-right tabular-nums", className)}>
      <span className="sr-only">{formatValue(amount, format)}</span>
      <span aria-hidden="true" className="invisible">{formatValue(amount, format)}</span>
      <span aria-hidden="true" className="absolute inset-y-0 right-0">{formatValue(safe ? display : amount, format)}</span>
    </span>
  );
}
