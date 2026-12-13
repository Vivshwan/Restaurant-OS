import { CardSkeleton, Skeleton, TableSkeleton } from "@/components/shared/skeleton";

export default function LoadingOrders() {
  return (
    <div role="status" aria-label="Loading live orders" className="space-y-4">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-12 w-full" />
      <div className="grid gap-3 md:grid-cols-3">
        {["Placed", "Preparing", "Served and completed"].map((status) => <CardSkeleton key={status} label={`Loading ${status.toLowerCase()} orders`} />)}
      </div>
      <TableSkeleton label="Loading completed transactions" />
    </div>
  );
}
