import { Skeleton } from "@/components/shared/skeleton";

export default function MenuLoading() {
  return (
    <div role="status" className="mx-auto max-w-5xl space-y-5 px-5 pt-6 sm:px-8">
      <span className="sr-only">Loading menu</span>
      <div className="flex justify-between border-y-4 border-double border-border py-5">
        <Skeleton className="h-9 w-3/5" />
        <Skeleton className="h-9 w-12" />
      </div>
      <Skeleton className="h-11 w-full" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 border-b border-border py-3">
          <Skeleton className="size-22 shrink-0" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
