import { PageHeader } from "@/components/shared/page-header";
import { CardSkeleton, TableSkeleton } from "@/components/shared/skeleton";

export default function InventoryLoading() {
  return <div className="space-y-4">
    <PageHeader title="Inventory" />
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, index) => <CardSkeleton key={index} label="Loading stock totals" />)}
    </div>
    <TableSkeleton label="Loading inventory" />
  </div>;
}
