import { cn, formatINR } from "@/lib/utils";

const wholeRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function Price({ amount, className }: { amount: number; className?: string }) {
  const formattedAmount = Number.isInteger(amount) ? wholeRupees.format(amount) : formatINR(amount);
  return <span className={cn("whitespace-nowrap tabular-nums", className)}>{formattedAmount}</span>;
}
