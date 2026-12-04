import type { ComponentProps } from "react";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function AdminTable({ className, ...props }: ComponentProps<typeof Table>) {
  return (
    <Table
      containerClassName="max-h-[min(68dvh,42rem)] overflow-auto"
      className={cn("[&_td]:py-1.5 [&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-muted [&_th]:shadow-[0_1px_var(--border)]", className)}
      {...props}
    />
  );
}
