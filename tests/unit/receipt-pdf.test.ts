import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { renderReceiptPdf } from "@/components/receipt/receipt-pdf";
import type { ReceiptData } from "@/lib/receipt-data";

const bill: ReceiptData = {
  number: "INV-20261209ABC123",
  title: "BILL",
  header: [{ text: "Test restaurant", kind: "restaurant" }, { text: "BILL", kind: "title" }],
  metadata: [{ text: "Table 10" }],
  banners: [],
  items: [{ id: "1", rows: [
    { text: "2 × Pizza", value: "₹1,500.00" },
    { text: "Cheese Burst", kind: "detail" },
    { text: "Extra cheese", kind: "detail" },
  ] }],
  totals: [{ text: "Grand total", value: "₹1,500.00", kind: "total" }],
  paymentRows: [{ text: "PAID · 9 Dec 2026 IST" }],
};

describe("server receipt PDF", () => {
  it.each([
    { paper: "thermal", width: 80 * 72 / 25.4 },
    { paper: "a4", width: 595.28 },
  ] as const)("renders a one-page $paper PDF with an embedded rupee glyph", async ({ paper, width }) => {
    const pdf = (await renderReceiptPdf(bill, paper)).toString("latin1");
    expect(pdf).toMatch(/^%PDF-/);
    const pages = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
    expect(pages).toHaveLength(1);
    expect(Number(pages[0][1])).toBeCloseTo(width, 2);
    const streams = [...pdf.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)];
    const decoded = streams.map(([, bytes]) => inflateSync(Buffer.from(bytes, "latin1")).toString());
    expect(decoded.some((stream) => stream.includes("begincmap") && /<20b9>/i.test(stream))).toBe(true);
  });
});
