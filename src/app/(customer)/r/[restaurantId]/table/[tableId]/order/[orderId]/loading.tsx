import { GuestTheme } from "@/components/customer/guest-theme";
import { CardSkeleton, Skeleton } from "@/components/shared/skeleton";

export default function OrderLoading() {
  return (
    <GuestTheme className="min-h-dvh">
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-120 items-center justify-between gap-3 px-4">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-7 w-19" />
        </div>
      </div>
      <div className="mx-auto grid max-w-120 gap-3 px-4 pt-4">
        <CardSkeleton label="Loading order details" />
        <CardSkeleton label="Loading item summary" />
      </div>
    </GuestTheme>
  );
}
