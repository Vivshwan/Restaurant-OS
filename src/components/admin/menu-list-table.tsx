import type { ReactNode } from "react";
import { AdminRows } from "@/components/admin/admin-rows";
import { AdminTable } from "@/components/admin/admin-table";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function MenuListTable({ label, columns, children, view, rowOffset }: {
  label: string; columns: string[]; children: ReactNode; view?: string; rowOffset?: number;
}) {
  return (
    <AdminTable stacked aria-label={label}>
      <TableHeader>
        <TableRow>
          {columns.map((column) => <TableHead key={column} className={column === "Actions" ? "md:text-right" : undefined}>{column}</TableHead>)}
        </TableRow>
      </TableHeader>
      <AdminRows name={label} view={view} offset={rowOffset} mutable>{children}</AdminRows>
    </AdminTable>
  );
}
