import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton rounded-detail bg-muted", className)} />;
}

export function TableSkeleton({ label = "Loading rows", rows = 4 }: { label?: string; rows?: number }) {
  return (
    <div role="status" className="divide-y divide-border rounded-surface border border-border bg-card">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} aria-hidden="true" className="grid grid-cols-3 gap-3 p-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ label = "Loading details" }: { label?: string }) {
  return (
    <div role="status" className="space-y-3 rounded-surface border border-border bg-card p-5">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-5 w-2/5" />
      <Skeleton className="h-4 w-full max-w-copy" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}
