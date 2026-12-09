import { describe, expect, it } from "vitest";
import { billNumber, formatReceiptMoney, maskReceiptPhone, receiptTaxLine } from "@/lib/receipt-format";

describe("receipt formatting", () => {
  it("uses the order date in IST and uppercases the ID suffix", () => {
    expect(billNumber("order-abc123", new Date("2026-12-08T18:29:59Z"))).toBe("INV-20261208ABC123");
    expect(billNumber("order-abc123", new Date("2026-12-08T18:30:00Z"))).toBe("INV-20261209ABC123");
  });

  it("masks the phone while preserving only the last four digits", () => {
    expect(maskReceiptPhone("+91 98765-41234")).toBe("XXXXXX1234");
    expect(maskReceiptPhone("1234")).toBe("XXXXXXXXXX");
    expect(maskReceiptPhone(null)).toBe("");
  });

  it("formats rupees using Indian grouping and two decimal places", () => {
    expect(formatReceiptMoney(1234567.5)).toBe("₹12,34,567.50");
    expect(formatReceiptMoney(0)).toBe("₹0.00");
    expect(formatReceiptMoney(-0.5)).toBe("-₹0.50");
  });

  it("formats the stored tax as a single line or a combined CGST and SGST line", () => {
    expect(receiptTaxLine(5, 12.75, false)).toEqual({ text: "Tax (5%)", value: "₹12.75" });
    expect(receiptTaxLine(5, 12.75, true)).toEqual({ text: "CGST 2.5% + SGST 2.5%", value: "₹12.75" });
    expect(receiptTaxLine(7.5, 1, false)).toEqual({ text: "Tax (7.5%)", value: "₹1.00" });
  });
});
