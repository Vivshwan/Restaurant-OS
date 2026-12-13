import { Prisma } from "@/generated/prisma/client";

export {
  formatInventoryQuantity as formatQuantity,
  parseInventoryQuantity as parseQuantity,
  inventoryBaseUnitSchema,
} from "@/lib/inventory-units";

export const zero = new Prisma.Decimal(0);
export const maxQuantity = new Prisma.Decimal("999999999.999");
export const roundQuantity = (value: Prisma.Decimal) => value.toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
