export function tableLabel(number: number) {
  return `Table ${String(number).padStart(2, "0")}`;
}

export function TableChip({ number }: { number: number }) {
  return <span className="shrink-0 rounded-control bg-warning-subtle px-2.5 py-1.5 text-xs font-semibold text-accent-text">{tableLabel(number)}</span>;
}
