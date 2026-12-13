import type { ReactNode } from "react";
import { AdminTable } from "@/components/admin/admin-table";
import { TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function MenuListTable({ label, columns, children }: { label: string; columns: string[]; children: ReactNode }) {
  return (
    <AdminTable stacked aria-label={label}>
      <TableHeader>
        <TableRow>
          {columns.map((column) => <TableHead key={column} className={column === "Actions" ? "md:text-right" : undefined}>{column}</TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </AdminTable>
  );
}
