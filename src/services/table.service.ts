import "server-only";
import QRCode from "qrcode";
import { OrderStatus } from "@/generated/prisma/enums";
import { AdminMutationError, isPrismaError } from "@/lib/admin-mutation";
import { getTableMenuPath } from "@/lib/order-tracking";
import { prisma } from "@/lib/prisma";
import { MAX_TABLE_NUMBER, type TableMutation } from "@/validations/table";

export async function getAdminTables(restaurantId: string) {
  return prisma.table.findMany({
    where: { restaurantId },
    orderBy: { number: "asc" },
    select: { id: true, number: true, status: true },
  });
}

export type AdminTable = Awaited<ReturnType<typeof getAdminTables>>[number];

export function getNextTableNumber(tables: AdminTable[]) {
  const lastNumber = tables.at(-1)?.number ?? 0;
  if (lastNumber < MAX_TABLE_NUMBER) return Math.max(1, lastNumber + 1);

  let available = 1;
  for (const { number } of tables) {
    if (number > available) break;
    if (number === available) available++;
  }
  return available;
}

export async function getTableQrCodes(restaurantId: string, tables: AdminTable[]) {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const baseUrl = configuredUrl ? URL.parse(configuredUrl) : null;
  if (!baseUrl || !["http:", "https:"].includes(baseUrl.protocol) || baseUrl.search || baseUrl.hash || baseUrl.username || baseUrl.password) {
    return null;
  }

  const base = baseUrl.href.replace(/\/+$/, "");
  return Promise.all(tables.map(async ({ id, number }) => {
    const url = `${base}${getTableMenuPath(restaurantId, id)}`;
    const png = await QRCode.toDataURL(url, { width: 384, margin: 4, errorCorrectionLevel: "M" });
    return { id, number, url, png };
  }));
}

export type TableQrCode = NonNullable<Awaited<ReturnType<typeof getTableQrCodes>>>[number];

export async function updateAdminTables(restaurantId: string, input: TableMutation) {
  if (input.action === "create") {
    try {
      await prisma.table.create({ data: { restaurantId, number: input.number } });
    } catch (cause) {
      if (isPrismaError(cause, "P2002")) throw new AdminMutationError("That table number is already in use.", 409);
      throw cause;
    }
    return "Table added.";
  }

  try {
    await prisma.$transaction(async (db) => {
      // Order placement also locks the table row before adding an order.
      const tables = await db.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Table" WHERE id = ${input.id} AND "restaurantId" = ${restaurantId} FOR UPDATE
      `;
      if (!tables.length) throw new AdminMutationError("This table does not belong to your restaurant.", 403);

      const activeOrder = await db.order.findFirst({
        where: {
          restaurantId, tableId: input.id,
          status: { notIn: [OrderStatus.COMPLETED, OrderStatus.CANCELLED] },
        },
        select: { id: true },
      });
      if (activeOrder) throw new AdminMutationError("This table cannot be deleted while it has an active order.", 409);
      await db.table.delete({ where: { restaurantId_id: { restaurantId, id: input.id } } });
    });
  } catch (cause) {
    if (isPrismaError(cause, "P2003")) throw new AdminMutationError("This table is linked to past orders and cannot be deleted.", 409);
    throw cause;
  }
  return "Table deleted.";
}
