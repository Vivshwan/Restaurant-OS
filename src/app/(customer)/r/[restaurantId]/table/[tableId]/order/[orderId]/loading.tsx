import { Skeleton } from "@/components/shared/skeleton";

export default function OrderLoading() {
  return (
    <div role="status" className="mx-auto max-w-5xl space-y-5 px-5 pt-6 sm:px-8">
      <span className="sr-only">Loading your order</span>
      <div className="space-y-2 border-t border-border pt-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-48 max-w-full" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-surface border border-border bg-card p-4">
          <Skeleton className="h-6 w-36" />
          <div className="flex justify-around"><Skeleton className="size-10" /><Skeleton className="size-10" /><Skeleton className="size-10" /></div>
        </div>
        <div className="space-y-4 rounded-surface border border-border bg-card p-4">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    </div>
  );
}
