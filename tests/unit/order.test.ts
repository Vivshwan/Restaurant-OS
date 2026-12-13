import { expect, test, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { priceOrderItems } from "@/services/order-pricing.service";
import { placeOrder } from "@/services/order.service";
import { orderSchema } from "@/validations/order";

const transaction = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: transaction } }));

const scope = { restaurantId: "restaurant", tableId: "table" };
const customer = { id: "customer-one", verifiedPhone: "+919876543210" };
const category = { isArchived: false };
const option = (id: string, name: string, price: string) => ({
  id, name, priceDelta: new Prisma.Decimal(price), isAvailable: true, isArchived: false,
});
const pizza = {
  id: "pizza", name: "Margherita", price: new Prisma.Decimal("10.00"),
  isAvailable: true, isArchived: false, stockUnavailable: false, category,
  recipes: [], components: [],
  variants: [
    { id: "regular", name: "Regular", price: new Prisma.Decimal("10.00"), isAvailable: true, portionFactor: new Prisma.Decimal(1) },
    { id: "large", name: "Large", price: new Prisma.Decimal("20.00"), isAvailable: true, portionFactor: new Prisma.Decimal("1.5") },
  ],
  modifierGroups: [
    { group: { name: "Crust", selectionType: "SINGLE", isRequired: true, minSelect: 0, maxSelect: null, isArchived: false,
      options: [option("thin", "Thin crust", "0.00"), option("stuffed", "Stuffed crust", "3.00")] } },
    { group: { name: "Extras", selectionType: "MULTIPLE", isRequired: false, minSelect: 0, maxSelect: 2, isArchived: false,
      options: [option("olives", "Olives", "1.25"), option("cheese", "Cheese", "2.00"), option("dip", "Dip", "1.00")] } },
  ],
};
const pizzaLine = { menuItemId: "pizza", variantId: "large", optionIds: ["stuffed", "olives"], quantity: 1 };

function mockOrderDatabase(price: string, taxPercent: string, activeOrder: object | null = null) {
  const db = {
    $queryRaw: vi.fn(),
    table: { update: vi.fn().mockResolvedValue({ restaurant: { taxPercent: new Prisma.Decimal(taxPercent) } }) },
    menuItem: { findMany: vi.fn().mockResolvedValue([
      { id: "nachos", name: "Nachos", price: new Prisma.Decimal(price), isAvailable: true,
        category, variants: [], modifierGroups: [], recipes: [], components: [] },
    ]) },
    modifierOption: { findMany: vi.fn().mockResolvedValue([]) },
    inventoryItem: { findMany: vi.fn().mockResolvedValue([]) },
    order: {
      findFirst: vi.fn().mockResolvedValue(activeOrder),
      create: vi.fn().mockResolvedValue({ id: "new-order" }),
      update: vi.fn().mockResolvedValue({ id: "open-order" }),
    },
    orderItem: { createManyAndReturn: vi.fn().mockResolvedValue([{ id: "line" }]), update: vi.fn() },
  };
  transaction.mockImplementation((run: (client: typeof db) => unknown) => run(db));
  return db;
}

test("prices a new order from the restaurant menu and computes tax on the server", async () => {
  const db = mockOrderDatabase("8.50", "8.50");
  const input = orderSchema.parse({
    ...scope, subtotal: "0.01", tax: "0.00", total: "0.01",
    items: [{ menuItemId: "nachos", quantity: 3, unitPrice: "0.01" }],
  });

  await expect(placeOrder(input, customer)).resolves.toEqual({ orderId: "new-order" });
  expect(db.menuItem.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { restaurantId: scope.restaurantId, id: { in: ["nachos"] } },
  }));
  const [{ data: charge }] = db.order.create.mock.calls[0];
  expect([charge.subtotal.toFixed(2), charge.tax.toFixed(2), charge.total.toFixed(2)]).toEqual(["25.50", "2.17", "27.67"]);
  const [{ data: [line] }] = db.orderItem.createManyAndReturn.mock.calls[0];
  expect(line.unitPrice.toFixed(2)).toBe("8.50");
});

test("keeps saved prices on an open bill and rounds a half-paise of tax up", async () => {
  const db = mockOrderDatabase("2.03", "10", {
    id: "open-order", status: "PLACED",
    items: [{ menuItemId: "nachos", quantity: 3, unitPrice: new Prisma.Decimal("2.01") }],
    payments: [],
  });
  await placeOrder(orderSchema.parse({ ...scope, items: [{ menuItemId: "nachos", quantity: 4 }] }), customer);

  const [{ data: charge }] = db.order.update.mock.calls[0];
  expect([charge.subtotal.toFixed(2), charge.tax.toFixed(2), charge.total.toFixed(2)]).toEqual(["14.15", "1.42", "15.57"]);
  expect(db.order.create).not.toHaveBeenCalled();
});

function pricePizza(
  optionIds = pizzaLine.optionIds, isArchived = false, variantId: string | null = pizzaLine.variantId,
  modifierGroups: { group: (typeof pizza.modifierGroups)[number]["group"] }[] = pizza.modifierGroups,
) {
  const db = mockOrderDatabase("0", "0");
  db.menuItem.findMany.mockResolvedValue([{ ...pizza, isArchived, modifierGroups }]);
  const input = orderSchema.parse({
    ...scope, items: [{ ...pizzaLine, optionIds, variantId: variantId ?? undefined, unitPrice: "0.01" }],
  });
  return priceOrderItems(db as unknown as Prisma.TransactionClient, scope.restaurantId, input.items);
}

test("prices valid selections from the catalog and snapshots the names, options and portion", async () => {
  const [line] = await pricePizza();
  expect(line).toMatchObject({
    itemName: "Margherita", variantName: "Large", variantId: "large",
    selectedOptions: [
      { optionId: "stuffed", name: "Stuffed crust", priceDelta: "3.00" },
      { optionId: "olives", name: "Olives", priceDelta: "1.25" },
    ],
  });
  expect(line.unitPrice.toFixed(2)).toBe("24.25");
  expect(line.portionFactor?.toFixed(3)).toBe("1.500");
});

test.each([
  [["olives"], "Choose at least 1 option(s) for Crust."],
  [["thin", "stuffed"], "Choose at most 1 option(s) for Crust."],
  [["thin", "olives", "cheese", "dip"], "Choose at most 2 option(s) for Extras."],
  [["thin", "another-item-topping"], "An option does not belong to Margherita."],
  [["thin", "olives", "olives"], "Choose each option only once."],
])("rejects invalid option selections %j", async (optionIds, message) => {
  await expect(pricePizza(optionIds)).rejects.toMatchObject({ status: 400, message });
});

test("requires an available size belonging to the item", async () => {
  await expect(pricePizza(undefined, false, null)).rejects.toThrow("Choose a size for Margherita.");
  await expect(pricePizza(undefined, false, "another-item-size")).rejects.toThrow("That size does not belong to Margherita.");
  const db = mockOrderDatabase("0", "0");
  db.menuItem.findMany.mockResolvedValue([{ ...pizza, variants: [{ ...pizza.variants[1], isAvailable: false }] }]);
  await expect(placeOrder({ ...scope, items: [pizzaLine] }, customer)).rejects.toMatchObject({ status: 409, message: "Large is unavailable." });
});

test("rejects an archived item even when it is marked available", async () => {
  await expect(pricePizza(undefined, true)).rejects.toMatchObject({ status: 409, message: "Margherita is unavailable." });
});

test("rejects a stock-unavailable dish and a line exceeding current capacity", async () => {
  const db = mockOrderDatabase("0", "0");
  const recipe = { inventoryItemId: "cheese", quantityRequired: new Prisma.Decimal(100), inventoryItem: { restaurantId: scope.restaurantId } };
  const tracked = { ...pizza, recipes: [recipe] };
  db.menuItem.findMany.mockResolvedValue([{ ...tracked, stockUnavailable: true }]);
  const client = db as unknown as Prisma.TransactionClient;
  await expect(priceOrderItems(client, scope.restaurantId, orderSchema.parse({ ...scope, items: [pizzaLine] }).items))
    .rejects.toMatchObject({ status: 409, message: "Margherita is unavailable." });
  db.menuItem.findMany.mockResolvedValue([tracked]);
  db.inventoryItem.findMany.mockResolvedValue([{ id: "cheese", quantity: new Prisma.Decimal(150) }]);
  await expect(priceOrderItems(client, scope.restaurantId, orderSchema.parse({
    ...scope, items: [{ ...pizzaLine, quantity: 2 }],
  }).items)).rejects.toMatchObject({ status: 409, message: "Only 1 left for Margherita." });
});

test("rejects archived options and does not count them toward required selections or price", async () => {
  const modifierGroups = pizza.modifierGroups.map(({ group }) => ({
    group: { ...group, options: group.options.map((entry) => ["stuffed", "olives"].includes(entry.id) ? { ...entry, isArchived: true } : entry) },
  }));
  await expect(pricePizza(["stuffed"], false, "large", modifierGroups)).rejects.toMatchObject({
    status: 409, message: "Stuffed crust is unavailable.",
  });
  await expect(pricePizza(["thin", "olives"], false, "large", modifierGroups)).rejects.toMatchObject({
    status: 409, message: "Olives is unavailable.",
  });
  const [line] = await pricePizza(["thin"], false, "large", modifierGroups);
  expect(line.unitPrice.toFixed(2)).toBe("20.00");
  expect(line.selectedOptions.map(({ optionId }) => optionId)).toEqual(["thin"]);
});

test("ignores an archived required group and rejects selections from that group", async () => {
  const modifierGroups = pizza.modifierGroups.map(({ group }) => ({ group: { ...group, isArchived: group.name === "Crust" } }));
  const [line] = await pricePizza(["olives"], false, "large", modifierGroups);
  expect(line.unitPrice.toFixed(2)).toBe("21.25");
  await expect(pricePizza(["stuffed", "olives"], false, "large", modifierGroups)).rejects.toMatchObject({
    status: 409, message: "Crust is unavailable.",
  });
});

test("merges matching pending lines with reordered options and keeps different sizes and extras separate", async () => {
  const db = mockOrderDatabase("0", "0", {
    id: "open-order", status: "PLACED", payments: [],
    items: [{
      id: "existing-line", menuItemId: "pizza", itemName: "Margherita", variantId: "large", variantName: "Large",
      quantity: 2, unitPrice: new Prisma.Decimal("24.25"), portionFactor: new Prisma.Decimal("1.5"), note: null,
      inventorySnapshot: {},
      selectedOptions: [
        { priceDelta: "3.00", name: "Stuffed crust", optionId: "stuffed" },
        { priceDelta: "1.25", name: "Olives", optionId: "olives" },
      ],
    }],
  });
  db.menuItem.findMany.mockResolvedValue([pizza]);
  await placeOrder({ ...scope, items: [pizzaLine, { ...pizzaLine, variantId: "regular" }, { ...pizzaLine, optionIds: ["thin"] }] }, customer);
  expect(db.orderItem.update).toHaveBeenCalledWith({
    where: { id: "existing-line", orderId: "open-order" }, data: { quantity: 3 },
  });
  expect(db.orderItem.createManyAndReturn.mock.calls[0][0].data).toHaveLength(2);
});

test("appends only to the current customer's active bill and uses their verified phone", async () => {
  const db = mockOrderDatabase("8.50", "5");
  const input = orderSchema.parse({
    ...scope, guestPhone: "+919999999999", items: [{ menuItemId: "nachos", quantity: 1 }],
  });
  const openOrder = { id: "open-order", status: "PLACED", payments: [], items: [] };
  db.order.findFirst.mockImplementation(async ({ where }) => where.userId === customer.id ? openOrder : null);

  await expect(placeOrder(input, customer)).resolves.toEqual({ orderId: "open-order" });
  const other = { id: "customer-two", verifiedPhone: "+919876543211" };
  await expect(placeOrder(input, other)).resolves.toEqual({ orderId: "new-order" });
  expect(db.order.findFirst).toHaveBeenLastCalledWith(expect.objectContaining({
    where: { ...scope, userId: other.id, status: { in: ["PLACED", "PREPARING", "SERVED"] } },
  }));
  expect(db.order.create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ userId: other.id, guestPhone: other.verifiedPhone }),
  }));
});
