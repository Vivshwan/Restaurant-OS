import { Drumstick, Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

export function VegMarker({ isVeg }: { isVeg: boolean }) {
  const Icon = isVeg ? Leaf : Drumstick;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-detail px-1.5 py-0.5 text-xs font-semibold uppercase",
      isVeg ? "bg-success-subtle text-success" : "bg-danger-subtle text-destructive")}>
      <Icon aria-hidden="true" className="size-3 shrink-0" />{isVeg ? "Veg" : "Non-veg"}
    </span>
  );
}
