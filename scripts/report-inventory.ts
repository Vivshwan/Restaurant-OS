import { parseArgs } from "node:util";
import { databaseHost, reportInventoryError } from "./inventory-database";
import { inventoryPlan, printInventoryPlan } from "./inventory-plan";

async function main() {
  const { values } = parseArgs({ options: { "restaurant-id": { type: "string" } } });
  console.log(`Database host — ${databaseHost()}`);
  const { prisma } = await import("../src/lib/prisma");
  try {
    printInventoryPlan(await inventoryPlan(prisma, values["restaurant-id"]));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(reportInventoryError);
