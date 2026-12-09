"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { receiptPaperSize } from "@/lib/receipt-format";
import styles from "./receipt.module.css";

export function ReceiptToolbar({ children, initialPaper, path, backPath, backLabel, pdfUnavailable }: {
  children: ReactNode;
  initialPaper: ReturnType<typeof receiptPaperSize>;
  path: string;
  backPath: string;
  backLabel: string;
  pdfUnavailable: boolean;
}) {
  const [paper, setPaper] = useState(initialPaper);
  return (
    <>
      <div className="mx-auto grid max-w-lg gap-3">
        {pdfUnavailable && <p role="status" className="rounded-control border border-border bg-card p-3 text-sm">
          The PDF download is temporarily unavailable. Select Print and choose “Save as PDF” in the print dialog.
        </p>}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <label className="flex items-center gap-2 text-sm font-medium">
            Paper size
            <select className="h-10 rounded-control border border-control-border bg-card px-2"
              value={paper} onChange={(event) => setPaper(receiptPaperSize(event.target.value))}>
              <option value="thermal">80 mm</option>
              <option value="a4">A4</option>
            </select>
          </label>
          <Button type="button" onClick={() => window.print()}>Print</Button>
          <Button asChild variant="outline"><a href={`${path}/pdf?paper=${paper}`}>Download PDF</a></Button>
          <Button asChild variant="quiet"><Link href={backPath}>{backLabel}</Link></Button>
        </div>
      </div>
      <article data-receipt className={styles.receipt} data-paper={paper}>{children}</article>
    </>
  );
}
