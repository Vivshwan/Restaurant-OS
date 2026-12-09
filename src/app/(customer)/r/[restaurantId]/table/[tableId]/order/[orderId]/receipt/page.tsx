import { notFound } from "next/navigation";
import { ReceiptPage, receiptMetadata, type ReceiptSearch } from "@/components/receipt/receipt-page";
import { getTableOrderPath } from "@/lib/order-tracking";
import { getCustomerReceipt } from "@/lib/receipt-data";
import { customerReceiptPath, type ReceiptScope } from "@/lib/receipt-links";

export const dynamic = "force-dynamic";
export const metadata = receiptMetadata;

export default async function CustomerReceiptPage({ params, searchParams }: {
  params: Promise<ReceiptScope>;
  searchParams: ReceiptSearch;
}) {
  const scope = await params;
  const bill = await getCustomerReceipt(scope);
  if (!bill) notFound();
  return <ReceiptPage bill={bill} path={customerReceiptPath(scope)}
    backPath={getTableOrderPath(scope.restaurantId, scope.tableId, scope.orderId)}
    backLabel="Back to order" searchParams={searchParams} />;
}
