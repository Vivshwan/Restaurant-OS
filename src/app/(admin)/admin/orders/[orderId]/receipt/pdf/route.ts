import { getAdminReceipt } from "@/lib/receipt-data";
import { adminReceiptPath } from "@/lib/receipt-links";
import { receiptPdfResponse } from "@/lib/receipt-pdf-response";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return receiptPdfResponse(request, adminReceiptPath(orderId), () => getAdminReceipt(orderId));
}
