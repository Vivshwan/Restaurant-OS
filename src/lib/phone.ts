export const indianPhoneError = "Enter a valid Indian mobile number starting with 6, 7, 8 or 9.";

export function normalizeIndianPhone(value: string) {
  const match = /^(?:\+91|0)?([6-9][0-9]{9})$/.exec(value.trim());
  return match ? `+91${match[1]}` : null;
}

export function maskIndianPhone(phone: string) {
  return `+91 XXXXXX${phone.slice(-4)}`;
}
