import Image from "next/image";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { TableChip } from "@/components/customer/table-chip";

export function TableHeader({ name, number, logo }: { name: string; number: number; logo?: string }) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-2 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          {logo ? <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-detail bg-crest-surface">
            <Image src={logo} alt="" width={36} height={36} sizes={logo.endsWith(".png") ? "48px" : "36px"}
              className={logo.endsWith(".png") ? "size-9 scale-[1.35] object-contain" : "size-9 object-contain"} />
          </span> :
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-primary/65 font-display text-xs text-accent-text">CT</span>}
          <span className="wrap-break-word font-display text-lg leading-none font-semibold text-accent-text uppercase sm:text-xl">{name}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <TableChip number={number} />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
