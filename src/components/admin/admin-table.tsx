import type { ComponentProps } from "react";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function AdminTable({ className, stacked = false, ...props }: Omit<ComponentProps<typeof Table>, "containerProps"> & { stacked?: boolean }) {
  return (
    <Table
      containerProps={{
        className: cn("focus-visible:outline-offset-[-2px]", stacked ? "md:max-h-[min(68dvh,42rem)] md:overflow-auto" : "relative max-h-[min(68dvh,42rem)] overflow-auto"),
        tabIndex: stacked ? undefined : 0,
        role: stacked ? undefined : "region",
        "aria-label": stacked ? undefined : props["aria-label"],
      }}
      className={cn("[&_tbody_tr:hover]:bg-muted [&_td]:py-2 [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-muted [&_th]:shadow-[0_1px_var(--border)]",
        stacked && "max-md:block max-md:[&_thead]:sr-only max-md:[&_tbody]:block max-md:[&_tbody_tr]:block max-md:[&_tbody_tr]:py-2 max-md:[&_td]:block max-md:[&_td]:py-1.5",
        className)}
      role={stacked ? "table" : undefined}
      {...props}
    />
  );
}
