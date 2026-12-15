import { cn } from "@/lib/utils";

export function DrawnCheck({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={cn("motion-check", className)}>
      <path pathLength="1" d="m5 12 4 4L19 6" />
    </svg>
  );
}
