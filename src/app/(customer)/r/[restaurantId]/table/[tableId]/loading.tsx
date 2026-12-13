import { GuestTheme } from "@/components/customer/guest-theme";
import { Skeleton } from "@/components/shared/skeleton";

export default function MenuLoading() {
  return (
    <GuestTheme role="status" className="min-h-dvh">
      <span className="sr-only">Loading table</span>
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-7 w-16" />
        </div>
      </div>
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-3 sm:px-6">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-10 w-3/4 rounded-full" />
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-3 rounded-surface border border-border bg-card p-3">
            <Skeleton className="size-21 shrink-0 rounded-surface min-[390px]:size-24 sm:size-28" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </GuestTheme>
  );
}
