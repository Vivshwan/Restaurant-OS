import "server-only";
import type { ReceiptData } from "@/lib/receipt-data";
import { receiptPaperSize } from "@/lib/receipt-format";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function receiptPdfResponse(request: Request, path: string, loadBill: () => Promise<ReceiptData | null>) {
  const paper = receiptPaperSize(new URL(request.url).searchParams.get("paper"));
  try {
    const bill = await loadBill();
    if (!bill) return new Response("Bill not found.", { status: 404, headers });

    const { renderReceiptPdf } = await import("@/components/receipt/receipt-pdf");
    const pdf = await renderReceiptPdf(bill, paper);
    return new Response(new Uint8Array(pdf), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="bill-${bill.number}.pdf"`,
      },
    });
  } catch {
    return new Response(null, {
      status: 303,
      headers: { ...headers, Location: `${path}?paper=${paper}&pdf=unavailable` },
    });
  }
}
