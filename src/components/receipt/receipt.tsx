import type { ComponentType, ReactNode } from "react";
import type { ReceiptData, ReceiptRow } from "@/lib/receipt-data";

export type ReceiptSection = "header" | "metadata" | "banner" | "items" | "item" | "totals" | "payment" | "footer";

export function Receipt({ bill, Section, Row }: {
  bill: ReceiptData;
  Section: ComponentType<{ kind: ReceiptSection; children: ReactNode }>;
  Row: ComponentType<ReceiptRow>;
}) {
  const lines = (rows: ReceiptRow[]) => rows.map((row, index) => <Row key={index} {...row} />);
  return (
    <>
      <Section kind="header">{lines(bill.header)}</Section>
      <Section kind="metadata">{lines(bill.metadata)}</Section>
      {bill.banners.length > 0 && <Section kind="banner">{lines(bill.banners)}</Section>}
      <Section kind="items">
        {bill.items.length ? bill.items.map((item) => (
          <Section key={item.id} kind="item">{lines(item.rows)}</Section>
        )) : <Row text="No items recorded." />}
      </Section>
      <Section kind="totals">{lines(bill.totals)}</Section>
      <Section kind="payment">{lines(bill.paymentRows)}</Section>
      <Section kind="footer">
        <Row text="Thank you for dining with us." />
        <Row text="Ask our staff how to leave feedback." />
        <Row text="This is a computer-generated bill." />
      </Section>
    </>
  );
}
