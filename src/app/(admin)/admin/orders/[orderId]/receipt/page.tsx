import { notFound } from "next/navigation";
import { ReceiptPage, receiptMetadata, type ReceiptSearch } from "@/components/receipt/receipt-page";
import { getAdminReceipt } from "@/lib/receipt-data";
import { adminReceiptPath } from "@/lib/receipt-links";

export const dynamic = "force-dynamic";
export const metadata = receiptMetadata;

export default async function AdminReceiptPage({ params, searchParams }: {
  params: Promise<{ orderId: string }>;
  searchParams: ReceiptSearch;
}) {
  const { orderId } = await params;
  const bill = await getAdminReceipt(orderId);
  if (!bill) notFound();
  return <ReceiptPage bill={bill} path={adminReceiptPath(orderId)}
    backPath={`/admin/orders/history?order=${encodeURIComponent(orderId)}`}
    backLabel="Back to order details" searchParams={searchParams} />;
}
