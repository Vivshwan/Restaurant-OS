import { Skeleton, TableSkeleton } from "@/components/shared/skeleton";

export default function AdminLoading() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-8 w-48 max-w-full" />
      <TableSkeleton label="Loading admin page" />
    </div>
  );
}
