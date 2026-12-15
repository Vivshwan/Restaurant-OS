import type { ReactNode } from "react";
import type { Metadata } from "next";
import type { ReceiptData, ReceiptRow } from "@/lib/receipt-data";
import { receiptPaperSize } from "@/lib/receipt-format";
import { Receipt, type ReceiptSection } from "./receipt";
import { ReceiptToolbar } from "./receipt-toolbar";
import styles from "./receipt.module.css";

export const receiptMetadata: Metadata = {
  title: "Bill receipt",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export type ReceiptSearch = Promise<{ paper?: string; pdf?: string }>;

function Section({ kind, children }: { kind: ReceiptSection; children: ReactNode }) {
  if (kind === "header") return <header className={styles.header}>{children}</header>;
  if (kind === "footer") return <footer className={styles.footer}>{children}</footer>;
  return <div className={styles[kind]}>{children}</div>;
}

function Row({ text, value, kind }: ReceiptRow) {
  if (kind === "title") return <h1 className={styles.title}>{text}</h1>;
  if (value !== undefined) {
    return <p className={kind === "total" ? styles.grandTotal : styles.amountRow}><span>{text}</span><span>{value}</span></p>;
  }
  return <p className={kind && styles[kind]}>{text}</p>;
}

export async function ReceiptPage({ bill, path, backPath, backLabel, searchParams }: {
  bill: ReceiptData;
  path: string;
  backPath: string;
  backLabel: string;
  searchParams: ReceiptSearch;
}) {
  const { paper, pdf } = await searchParams;
  return (
    <div data-receipt-page className={`receipt-paper ${styles.layout}`}>
      <ReceiptToolbar initialPaper={receiptPaperSize(paper)} path={path} backPath={backPath} backLabel={backLabel}
        pdfUnavailable={pdf === "unavailable"}>
        <Receipt bill={bill} Section={Section} Row={Row} />
      </ReceiptToolbar>
    </div>
  );
}
