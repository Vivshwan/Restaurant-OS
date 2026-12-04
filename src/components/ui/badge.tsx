import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeTones = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info-subtle text-accent",
  success: "bg-success-subtle text-success",
  warning: "bg-warning-subtle text-warning",
  danger: "bg-danger-subtle text-destructive",
};

export type BadgeTone = keyof typeof badgeTones;

export function Badge({ className, tone = "neutral", ...props }: ComponentProps<"span"> & { tone?: BadgeTone }) {
  return <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-meta font-semibold", badgeTones[tone], className)} {...props} />;
}
