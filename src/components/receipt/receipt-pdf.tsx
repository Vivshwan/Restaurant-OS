import { join } from "node:path";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { ReceiptData, ReceiptRow } from "@/lib/receipt-data";
import type { receiptPaperSize } from "@/lib/receipt-format";
import { Receipt, type ReceiptSection } from "./receipt";

const fonts = join(process.cwd(), "public/fonts");
Font.register({ family: "Noto Sans", fonts: [
  { src: join(fonts, "noto-sans-latin-400-normal.woff") },
  { src: join(fonts, "noto-sans-latin-700-normal.woff"), fontWeight: 700 },
] });
Font.register({ family: "Noto Sans Extended", fonts: [
  { src: join(fonts, "noto-sans-latin-ext-400-normal.woff") },
  { src: join(fonts, "noto-sans-latin-ext-700-normal.woff"), fontWeight: 700 },
] });
Font.register({ family: "Noto Sans Devanagari", fonts: [
  { src: join(fonts, "noto-sans-devanagari-400-normal.woff") },
  { src: join(fonts, "noto-sans-devanagari-700-normal.woff"), fontWeight: 700 },
] });

const divider = { marginTop: 5, paddingTop: 5, borderTopWidth: 0.5, borderTopStyle: "dashed" } as const;
const styles = StyleSheet.create({
  page: { padding: 11.34, fontFamily: ["Noto Sans", "Noto Sans Extended", "Noto Sans Devanagari"], fontSize: 9, color: "#000" },
  a4: { padding: 34, fontSize: 11 },
  header: { textAlign: "center" },
  restaurant: { fontSize: 12, fontWeight: 700 },
  title: { marginTop: 4, fontSize: 15, fontWeight: 700 },
  metadata: divider,
  banner: { marginTop: 5, borderWidth: 0.7, padding: 3, textAlign: "center", fontWeight: 700 },
  items: divider,
  item: { marginBottom: 3 },
  totals: divider,
  payment: divider,
  footer: { ...divider, textAlign: "center", fontSize: 8 },
  detail: { marginLeft: 9 },
  note: { marginLeft: 9, fontSize: 8 },
  amount: { flexDirection: "row", justifyContent: "space-between", gap: 6 },
  label: { flexShrink: 1 },
  total: { marginTop: 3, fontSize: 12, fontWeight: 700 },
});

function Section({ kind, children }: { kind: ReceiptSection; children: ReactNode }) {
  return <View style={styles[kind]} wrap={kind === "items"}>{children}</View>;
}

function Row({ text, value, kind }: ReceiptRow) {
  if (value === undefined) return <Text style={kind && kind !== "banner" ? styles[kind] : {}}>{text}</Text>;
  return (
    <View style={kind === "total" ? [styles.amount, styles.total] : styles.amount}>
      <Text style={styles.label}>{text}</Text>
      <Text>{value}</Text>
    </View>
  );
}

export function renderReceiptPdf(bill: ReceiptData, paper: ReturnType<typeof receiptPaperSize>) {
  const a4 = paper === "a4";
  return renderToBuffer(
    <Document title={`${bill.title} ${bill.number}`}>
      <Page size={a4 ? "A4" : { width: 80 * 72 / 25.4 }} wrap={a4}
        style={a4 ? [styles.page, styles.a4] : styles.page}>
        <Receipt bill={bill} Section={Section} Row={Row} />
      </Page>
    </Document>,
  );
}
