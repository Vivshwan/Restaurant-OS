const indiaTimeZone = "Asia/Kolkata";
const billDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: indiaTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
});
const receiptDateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: indiaTimeZone, dateStyle: "medium", timeStyle: "short",
});
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export function billNumber(orderId: string, createdAt: Date) {
  const parts = Object.fromEntries(billDate.formatToParts(createdAt).map(({ type, value }) => [type, value]));
  return `INV-${parts.year}${parts.month}${parts.day}${orderId.slice(-6).toUpperCase()}`;
}

export function maskReceiptPhone(phone: string | null) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return digits.length > 4 ? `XXXXXX${digits.slice(-4)}` : digits ? "XXXXXXXXXX" : "";
}

export function formatReceiptMoney(amount: number) {
  return currency.format(amount);
}

export function formatReceiptDateTime(date: Date) {
  return `${receiptDateTime.format(date)} IST`;
}

export function receiptTaxLine(taxPercent: number, amount: number, splitTax: boolean) {
  const percent = (value: number) => `${Number(value.toFixed(3))}%`;
  return {
    text: splitTax ? `CGST ${percent(taxPercent / 2)} + SGST ${percent(taxPercent / 2)}` : `Tax (${percent(taxPercent)})`,
    value: formatReceiptMoney(amount),
  };
}

export function receiptPaperSize(value: unknown) {
  return value === "a4" ? "a4" : "thermal";
}
