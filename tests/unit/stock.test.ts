import { expect, test, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { canMake, refreshInventoryAvailability } from "@/services/inventory/availability";
import { resolveConsumption, resolveDish, resolveOption, type Catalog, type Dish } from "@/services/inventory/consumption";
import { cancelOrderStock, deductOrderStock } from "@/services/inventory/order-stock";
import { requiresStockCountNote, weightedUnitCost } from "@/services/inventory/operations";
import { formatQuantity, parseQuantity } from "@/services/inventory/units";

vi.mock("@/lib/admin-restaurant", () => ({ getAdminRestaurant: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const decimal = (input: string | number) => new Prisma.Decimal(input);
const restaurantId = "restaurant";
const price = decimal(200);
const recipe = (inventoryItemId: string, quantity: number) => ({
  inventoryItemId, quantityRequired: decimal(quantity), inventoryItem: { restaurantId },
});
const pizza: Dish = {
  id: "pizza", name: "Margherita Pizza", price, costPrice: null, stockUnavailable: false,
  variants: [["regular", 1], ["medium", 1.8], ["large", 2.6]].map(([id, factor]) => ({
    id: String(id), name: String(id), costPrice: null, portionFactor: decimal(factor), price, stockUnavailable: false, isDefault: id === "regular",
  })),
  recipes: [recipe("dough", 150), recipe("sauce", 50), recipe("mozzarella", 100), recipe("basil", 3), recipe("oil", 5)],
  components: [],
};
const bundle = (id: string): Dish => ({
  id, name: id, price, costPrice: null, stockUnavailable: false, variants: [],
  recipes: [recipe("fries", 150)], components: [{ componentMenuItemId: pizza.id, componentVariantId: "regular", quantity: decimal(1) }],
});
function catalog() {
  const result: Catalog = {
    restaurantId, dishes: new Map([[pizza.id, pizza], ["combo", bundle("combo")]]),
    options: new Map([["cheese", {
      id: "cheese", stockUnavailable: false, ingredients: [{
        inventoryItemId: "mozzarella", inventoryItem: { restaurantId }, quantity: decimal(40), scalesWithVariant: true,
      }],
    }], ["dip", {
      id: "dip", stockUnavailable: false, ingredients: [{
        inventoryItemId: "dip", inventoryItem: { restaurantId }, quantity: decimal(30), scalesWithVariant: false,
      }],
    }]]),
  };
  return result;
}
const numbers = (consumption: Map<string, Prisma.Decimal>) =>
  Object.fromEntries([...consumption].map(([id, quantity]) => [id, quantity.toNumber()]));

test("formats and parses base units without floating-point noise", () => {
  expect(formatQuantity(1500, "g")).toBe("1.5 kg");
  expect(formatQuantity(2500, "ml")).toBe("2.5 l");
  expect(formatQuantity(3, "pcs")).toBe("3 pcs");
  expect(formatQuantity(0.1 + 0.2, "g")).toBe("0.3 g");
  expect(parseQuantity("2 kg", "g")).toEqual({ unit: "g", quantity: 2000 });
  expect(parseQuantity("2.5 l")).toEqual({ unit: "ml", quantity: 2500 });
  expect(() => parseQuantity("2 kg", "ml")).toThrow();
});

test("scales the worked Margherita recipe and modifiers using the saved factor", () => {
  const base = { menuItemId: "pizza", variantId: "medium", portionFactor: decimal(1.8), quantity: 1 };
  expect(numbers(resolveConsumption(base, catalog()))).toEqual({ dough: 270, sauce: 90, mozzarella: 180, basil: 5.4, oil: 9 });
  expect(numbers(resolveConsumption({ ...base, variantId: "removed", quantity: 2,
    selectedOptions: [{ optionId: "cheese" }, { optionId: "dip" }] }, catalog())))
    .toMatchObject({ dough: 540, mozzarella: 504, dip: 60 });
  expect(numbers(resolveConsumption({ ...base, inventorySnapshot: { dough: "240" } }))).toEqual({ dough: 240 });
});

test("expands recursive combos, includes direct ingredients, and rejects cycles", () => {
  const data = catalog();
  const nested = { ...bundle("nested"), recipes: [], components: [{ componentMenuItemId: "combo", componentVariantId: null, quantity: decimal(2) }] };
  data.dishes.set(nested.id, nested);
  expect(numbers(resolveDish(data, "nested"))).toMatchObject({ mozzarella: 200, fries: 300, dough: 300 });
  data.dishes.set("combo", { ...bundle("combo"), components: [{ componentMenuItemId: "nested", componentVariantId: null, quantity: decimal(1) }] });
  expect(() => resolveDish(data, "combo")).toThrow("cycle");
});

test("computes variant, option and combo availability and only changes affected stock flags", async () => {
  const data = catalog();
  data.dishes.set("combo2", bundle("combo2"));
  data.dishes.set("combo3", bundle("combo3"));
  const balances = new Map(Object.entries({ dough: 1000, sauce: 1000, mozzarella: 150, basil: 100, oil: 100, fries: 500, dip: 29 })
    .map(([id, quantity]) => [id, decimal(quantity)]));
  expect(["regular", "medium", "large"].map((id) => canMake(resolveDish(data, "pizza", id), balances).canMake)).toEqual([1, 0, 0]);
  expect(canMake(resolveOption(data, "dip"), balances)).toEqual({ canMake: 0, untracked: false });
  expect(canMake(resolveOption(data, "no-mapping"), balances)).toEqual({ canMake: null, untracked: true });
  expect(canMake(resolveDish(data, "combo"), balances).canMake).toBe(1);
  const db = {
    inventoryItem: { findMany: vi.fn().mockResolvedValue([...balances].map(([id, quantity]) => ({ id, quantity }))) },
    menuItemVariant: { updateMany: vi.fn() }, menuItem: { updateMany: vi.fn() }, modifierOption: { updateMany: vi.fn() },
  };
  await refreshInventoryAvailability(db as unknown as Prisma.TransactionClient, restaurantId, { ingredientIds: ["mozzarella"] }, data);
  expect(db.menuItemVariant.updateMany).toHaveBeenCalledExactlyOnceWith({
    where: { id: { in: ["medium", "large"] }, menuItem: { restaurantId } },
    data: { stockUnavailable: true },
  });
  expect(db.menuItem.updateMany).not.toHaveBeenCalled();
  expect(db.modifierOption.updateMany).not.toHaveBeenCalled();
});

function stockDatabase(balance: number, portion = "10") {
  const line = { id: "line", menuItemId: "pizza", quantity: 1, stockDeductedQuantity: 0,
    stockDeducted: false, inventorySnapshot: { mozzarella: portion } };
  const stock = { id: "mozzarella", quantity: decimal(balance), unitCost: decimal("0.38") };
  const ledger: Prisma.StockMovementCreateManyInput[] = [];
  const db = {
    $executeRaw: vi.fn(async (_template: TemplateStringsArray, values: Prisma.Sql) => {
      const [id, before, change] = values.values;
      if (id !== stock.id || !stock.quantity.eq(before as Prisma.Decimal)) return 0;
      stock.quantity = stock.quantity.plus(change as Prisma.Decimal);
      return 1;
    }),
    orderItem: {
      findMany: vi.fn(async () => [line]),
      updateMany: vi.fn(async ({ where, data }) => {
        if (where.stockDeductedQuantity !== line.stockDeductedQuantity) return { count: 0 };
        line.stockDeductedQuantity = data.stockDeductedQuantity;
        line.stockDeducted = data.stockDeducted;
        return { count: 1 };
      }),
    },
    inventoryItem: {
      findMany: vi.fn(async () => [{ ...stock }]),
    },
    menuItem: { findMany: vi.fn().mockResolvedValue([]) },
    modifierOption: { findMany: vi.fn().mockResolvedValue([]) },
    stockMovement: {
      createMany: vi.fn(async ({ data }) => { ledger.push(...data); }),
      findMany: vi.fn(async () => ledger.filter(({ type }) => type === "ORDER_DEDUCTION")),
    },
  };
  return { db, line, stock, ledger, client: db as unknown as Prisma.TransactionClient };
}

test("claims once, retries safely, and deducts only the appended units", async () => {
  const { client, line, stock, ledger } = stockDatabase(50);
  await deductOrderStock(client, restaurantId, "order");
  await deductOrderStock(client, restaurantId, "order");
  expect(ledger).toHaveLength(1);
  line.quantity = 3;
  await deductOrderStock(client, restaurantId, "order");
  expect(line.stockDeductedQuantity).toBe(3);
  expect(ledger.map(({ quantityChange }) => String(quantityChange))).toEqual(["-10", "-20"]);
  expect(stock.quantity.toNumber()).toBe(20);
});

test("writes a zero-floor shortfall and flags the ingredient for a count", async () => {
  const { client, db, stock, ledger } = stockDatabase(3);
  await deductOrderStock(client, restaurantId, "order");
  expect(stock.quantity.toNumber()).toBe(0);
  expect(ledger[0]).toMatchObject({ inventoryOrderItemId: "line", quantityChange: decimal(-3), shortfall: decimal(7), balanceAfter: decimal(0) });
  expect(db.$executeRaw.mock.calls[0][1].values[3]).toBe(true);
});

test.each([["RESTORE", "CANCEL_RESTORE", 50, 10], ["WASTE", "WASTAGE", 40, 0]] as const)(
  "cancels with %s using the historical ledger",
  async (action, type, balance, change) => {
    const { client, line, stock, ledger } = stockDatabase(50);
    await deductOrderStock(client, restaurantId, "order");
    line.inventorySnapshot.mozzarella = "999";
    await cancelOrderStock(client, restaurantId, "order", action);
    expect(stock.quantity.toNumber()).toBe(balance);
    expect(ledger[1]).toMatchObject({ type, quantityChange: decimal(change), inventoryOrderItemId: "line" });
    if (action === "WASTE") expect(ledger[1].reason).toBe("Cancelled after preparation");
  },
);

test("weights costs and requires count notes only above ten percent variance", () => {
  expect(weightedUnitCost(decimal(100), decimal("0.3"), decimal(50), decimal("0.6")).toString()).toBe("0.4");
  expect(weightedUnitCost(decimal(0), decimal("0.3"), decimal(50), decimal("0.6")).toString()).toBe("0.6");
  expect(requiresStockCountNote(decimal(100), decimal(90))).toBe(false);
  expect(requiresStockCountNote(decimal(100), decimal(111))).toBe(true);
  expect(requiresStockCountNote(decimal(0), decimal(1))).toBe(true);
});
