import { GuestTheme } from "@/components/customer/guest-theme";
import { CardSkeleton, Skeleton } from "@/components/shared/skeleton";

export default function FeedbackLoading() {
  return (
    <GuestTheme className="min-h-dvh">
      <div className="mx-auto grid max-w-120 gap-3 px-4 pt-4">
        <Skeleton className="h-11 rounded-surface" />
        <CardSkeleton label="Loading payment details" />
        <CardSkeleton label="Loading feedback" />
      </div>
    </GuestTheme>
  );
}
