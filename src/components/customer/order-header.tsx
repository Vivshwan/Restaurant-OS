import { House } from "lucide-react";
import Link from "next/link";
import { TableChip } from "@/components/customer/table-chip";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";

export function OrderHeader({ name, number, menuPath, completed }: {
  name: string; number: number; menuPath: string; completed?: boolean;
}) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex min-h-16 max-w-120 flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="wrap-break-word font-display text-lg font-semibold text-accent-text">{name}</span>
          <TableChip number={number} />
        </div>
        {completed ? (
          <span className="rounded-full bg-success-subtle px-2.5 py-1.5 text-xs font-semibold text-success">Dine-in completed</span>
        ) : (
          <Button asChild variant="quiet" className="size-11 px-0">
            <Link href={menuPath} aria-label="Back to menu"><House aria-hidden="true" className="size-5" /></Link>
          </Button>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
