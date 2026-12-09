import { getCustomerReceipt } from "@/lib/receipt-data";
import { customerReceiptPath, type ReceiptScope } from "@/lib/receipt-links";
import { receiptPdfResponse } from "@/lib/receipt-pdf-response";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<ReceiptScope> }) {
  const scope = await params;
  return receiptPdfResponse(request, customerReceiptPath(scope), () => getCustomerReceipt(scope));
}
