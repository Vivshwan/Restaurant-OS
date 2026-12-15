import { Shield, Utensils } from "lucide-react";
import { cn } from "@/lib/utils";

export function HomeMark({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative inline-grid size-10 shrink-0 place-items-center text-accent-text", className)}>
      <Shield className="absolute inset-0 size-full" strokeWidth={1.15} />
      <Utensils className="size-[44%]" strokeWidth={1.7} />
    </span>
  );
}
