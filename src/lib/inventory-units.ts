import { z } from "zod";

export const inventoryBaseUnitSchema = z.enum(["g", "ml", "pcs"]);
export type InventoryBaseUnit = z.infer<typeof inventoryBaseUnitSchema>;

const inputUnits = {
  g: { unit: "g", multiplier: 1 },
  kg: { unit: "g", multiplier: 1000 },
  ml: { unit: "ml", multiplier: 1 },
  l: { unit: "ml", multiplier: 1000 },
  pcs: { unit: "pcs", multiplier: 1 },
} as const;

const quantityWithUnit = z.string().trim().toLowerCase()
  .regex(/^[+-]?\d{1,9}(?:\.\d{1,6})?\s*(?:kg|g|ml|l|pcs)$/);

export function parseInventoryQuantity(input: string, expectedUnit?: InventoryBaseUnit) {
  const value = quantityWithUnit.parse(input);
  const [, amount, suffix] = /^([+-]?\d+(?:\.\d+)?)\s*(kg|g|ml|l|pcs)$/.exec(value)!;
  const { unit, multiplier } = inputUnits[suffix as keyof typeof inputUnits];
  if (expectedUnit && unit !== expectedUnit) {
    throw new Error(`Expected a quantity measured in ${expectedUnit}.`);
  }
  const [whole, fraction = ""] = amount.split(".");
  const millionths = Number(whole) * 1_000_000 + Math.sign(Number(amount)) * Number(fraction.padEnd(6, "0"));
  const divisor = 1000 / multiplier;
  if (millionths % divisor !== 0 || Math.abs(millionths / divisor) > 999_999_999_999) {
    throw new Error("Base-unit quantity must fit nine whole digits and three decimal places.");
  }
  return { quantity: millionths / divisor / 1000, unit };
}

const quantityFormat = new Intl.NumberFormat("en", { useGrouping: false, maximumFractionDigits: 6 });

export function formatInventoryQuantity(quantity: number | string, unit: InventoryBaseUnit) {
  const amount = Number(quantity);
  if (unit !== "pcs" && Math.abs(amount) >= 1000) {
    return `${quantityFormat.format(amount / 1000)} ${unit === "g" ? "kg" : "l"}`;
  }
  return `${quantityFormat.format(amount)} ${unit}`;
}
