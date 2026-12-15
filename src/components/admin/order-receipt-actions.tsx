import { Download, Printer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { adminReceiptPath } from "@/lib/receipt-links";

export function OrderReceiptActions({ orderId, compact = false }: { orderId: string; compact?: boolean }) {
  const receiptPath = adminReceiptPath(orderId);
  return (
    <>
      <Button asChild variant="outline" className="h-11 px-2.5 text-xs">
        <Link href={receiptPath} prefetch={false}><Printer aria-hidden="true" className="size-3.5" /> Print receipt</Link>
      </Button>
      <Button asChild variant="outline" className="h-11 px-2.5 text-xs">
        <a href={`${receiptPath}/pdf`} aria-label="Download PDF"><Download aria-hidden="true" className="size-3.5" /> {compact ? "PDF" : "Download PDF"}</a>
      </Button>
    </>
  );
}
