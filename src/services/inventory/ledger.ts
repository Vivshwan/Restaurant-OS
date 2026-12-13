import "server-only";
import { z } from "zod";
import { Prisma, StockMovementType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const ledgerQuery = z.object({
  kind: z.enum(["all", "purchases", "waste"]).default("all"),
  ingredient: z.string().trim().min(1).max(128).optional(),
  type: z.enum(StockMovementType).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  order: z.string().trim().min(1).max(128).optional(),
  supplier: z.string().trim().min(1).max(120).optional(),
  invoice: z.string().trim().min(1).max(120).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  export: z.literal("csv").optional(),
}).refine(({ from, to }) => !from || !to || from <= to, { message: "End date must be on or after the start date." });
type LedgerQuery = z.infer<typeof ledgerQuery>;

const select = {
  id: true, type: true, createdAt: true, createdById: true,
  quantityChange: true, balanceAfter: true, unitCost: true, reason: true, shortfall: true,
  supplierName: true, invoiceNumber: true, invoiceDate: true,
  inventoryItem: { select: { id: true, name: true, unit: true } },
  orderItem: { select: { orderId: true } }, inventoryOrderItem: { select: { orderId: true } },
} satisfies Prisma.StockMovementSelect;
const orderBy = [{ createdAt: "desc" }, { id: "desc" }] satisfies Prisma.StockMovementOrderByWithRelationInput[];
type SelectedRow = Prisma.StockMovementGetPayload<{ select: typeof select }>;

function dayStart(date: string) {
  return new Date(`${date}T00:00:00.000+05:30`);
}

function literalContains(value: string) {
  return { contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
}

function whereFor(restaurantId: string, filters: LedgerQuery): Prisma.StockMovementWhereInput {
  const { kind, ingredient, type, from, to, order, supplier, invoice } = filters;
  const date = kind === "purchases" ? (value: string) => new Date(`${value}T00:00:00.000Z`) : dayStart;
  const range = { gte: from ? date(from) : undefined, lt: to ? new Date(date(to).getTime() + 86_400_000) : undefined };
  const orderFilter = order ? { order: { restaurantId, id: literalContains(order) } } : undefined;
  return {
    inventoryItem: { restaurantId }, inventoryItemId: ingredient,
    type: kind === "purchases" ? "RESTOCK" : kind === "waste" ? "WASTAGE" : type,
    createdAt: kind === "purchases" ? undefined : range,
    invoiceDate: kind === "purchases" ? range : undefined,
    supplierName: supplier ? literalContains(supplier) : undefined,
    invoiceNumber: invoice ? literalContains(invoice) : kind === "purchases" ? { not: null } : undefined,
    OR: orderFilter ? [{ orderItem: orderFilter }, { inventoryOrderItem: orderFilter }] : undefined,
  };
}

async function serialize(rows: SelectedRow[]) {
  const ids = [...new Set(rows.flatMap(({ createdById }) => createdById ? [createdById] : []))];
  const users = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
  const names = new Map(users.map(({ id, name }) => [id, name]));
  return rows.map(({ inventoryItem, createdAt, createdById, balanceAfter, unitCost, quantityChange, shortfall,
    orderItem, inventoryOrderItem, invoiceDate, ...row }) => ({
    ...row, ingredient: inventoryItem, createdAt: createdAt.toISOString(), actor: createdById ? names.get(createdById) ?? null : null,
    balanceAfter: balanceAfter?.toString() ?? null, unitCost: unitCost?.toString() ?? null,
    quantityChange: quantityChange.toString(), shortfall: shortfall.toString(),
    value: unitCost?.times(quantityChange).toFixed(2) ?? null,
    orderId: inventoryOrderItem?.orderId ?? orderItem?.orderId ?? null,
    invoiceDate: invoiceDate?.toISOString().slice(0, 10) ?? null,
  }));
}

export async function getInventoryLedger(restaurantId: string, filters: LedgerQuery) {
  const pageSize = filters.kind === "all" ? 25 : 10;
  const where = whereFor(restaurantId, filters);
  const total = await prisma.stockMovement.count({ where });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(filters.page, pages);
  const rows = await prisma.stockMovement.findMany({ where, select, orderBy, skip: (page - 1) * pageSize, take: pageSize });
  return { rows: await serialize(rows), page, pages, total };
}

export type InventoryLedger = Awaited<ReturnType<typeof getInventoryLedger>>;

function csvCell(input: string | null, number = false) {
  const value = input ?? "";
  const safe = !number && /^[\s]*[=+@-]|^[\r\n\t]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function inventoryLedgerExport(restaurantId: string, filters: LedgerQuery) {
  const where = whereFor(restaurantId, filters);
  const encoder = new TextEncoder();
  let cursor: string | undefined;
  return new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("\uFEFFDate (UTC),Ingredient,Type,Change,Base unit,Balance,Unit cost (INR per base unit),Value (INR),Reason,Order,User,Shortfall,Supplier,Invoice,Invoice date\r\n"));
    },
    async pull(controller) {
      const batch = await prisma.stockMovement.findMany({
        where, select, orderBy, take: 200, cursor: cursor ? { id: cursor } : undefined, skip: cursor ? 1 : 0,
      });
      const rows = await serialize(batch);
      if (rows.length) {
        const csv = rows.map((row) => [csvCell(row.createdAt), csvCell(row.ingredient.name), csvCell(row.type),
          csvCell(row.quantityChange, true), csvCell(row.ingredient.unit), csvCell(row.balanceAfter, true),
          csvCell(row.unitCost, true), csvCell(row.value, true), csvCell(row.reason), csvCell(row.orderId), csvCell(row.actor),
          csvCell(row.shortfall, true), csvCell(row.supplierName), csvCell(row.invoiceNumber), csvCell(row.invoiceDate),
        ].join(",")).join("\r\n");
        controller.enqueue(encoder.encode(`${csv}\r\n`));
      }
      cursor = batch.at(-1)?.id;
      if (batch.length < 200) controller.close();
    },
  }), { headers: {
    "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="inventory-movements.csv"',
    "Cache-Control": "private, no-store",
  } });
}
