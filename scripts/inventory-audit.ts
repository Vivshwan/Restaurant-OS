import { parseArgs } from "node:util";
import { databaseHost, reportInventoryError } from "./inventory-database";

async function main() {
  const { values } = parseArgs({ options: { summary: { type: "boolean" } } });
  console.log(`Database host — ${databaseHost()}`);
  const { prisma } = await import("../src/lib/prisma");
  try {
    // One statement gives both checks the same read snapshot while orders are being placed.
    const problems = await prisma.$queryRaw<{
      problem: string; restaurantId: string; id: string; label: string; actual: string; expected: string;
    }[]>`
      SELECT 'ingredient balance' AS problem, i."restaurantId", i.id, i.name AS label,
             i.quantity::text AS actual, COALESCE(SUM(m."quantityChange"), 0)::text AS expected
      FROM "InventoryItem" i LEFT JOIN "StockMovement" m ON m."inventoryItemId" = i.id
      GROUP BY i.id
      HAVING i.quantity <> COALESCE(SUM(m."quantityChange"), 0)
      UNION ALL
      SELECT 'order deduction quantity', o."restaurantId", oi.id, COALESCE(oi."itemName", mi.name),
             oi."stockDeductedQuantity"::text, oi.quantity::text
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" JOIN "MenuItem" mi ON mi.id = oi."menuItemId"
      WHERE oi."stockDeductedQuantity" <> oi.quantity
        AND (o.status IN ('PREPARING', 'SERVED') OR oi."stockDeducted" OR oi."stockDeductedQuantity" > 0)
      ORDER BY 1, 2, 3
    `;
    if (problems.length) {
      if (!values.summary) console.table(problems);
      console.log(`${problems.filter(({ problem }) => problem === "ingredient balance").length} inventory balances and ${problems.filter(({ problem }) => problem === "order deduction quantity").length} order item quantities failed audit.`);
      process.exitCode = 1;
    } else {
      console.log("Inventory ledger and prepared order quantities reconcile.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(reportInventoryError);
