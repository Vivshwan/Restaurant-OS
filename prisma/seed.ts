import "dotenv/config";
import { hash } from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getSeedCredentials, requireSeedPermission, SeedConfigurationError } from "./seed-safety";

const menu = [
  { name: "Small Plates", items: [
    ["Nachos", "Corn chips with black beans, cheddar and salsa", "8.50", true],
    ["Garlic Bread", "Toasted sourdough with garlic butter", "5.00", true],
    ["Crispy Wings", "Chicken wings with a smoky glaze", "9.50", false],
    ["Bruschetta", "Tomatoes, basil and olive oil on toast", "7.00", true],
  ] },
  { name: "Mains", items: [
    ["Margherita Pizza", "Tomato, mozzarella and fresh basil", "13.00", true],
    ["Chicken Burger", "Grilled chicken with lettuce and house sauce", "14.00", false],
    ["Mushroom Risotto", "Arborio rice with roasted mushrooms", "15.00", true],
    ["Grilled Salmon", "Salmon with lemon and seasonal greens", "19.00", false],
    ["Garden Bowl", "Roasted vegetables, grains and herbed dressing", "12.00", true],
  ] },
  { name: "Desserts", items: [
    ["Chocolate Brownie", "Warm chocolate brownie with vanilla ice cream", "6.75", true],
    ["Lemon Tart", "Shortcrust pastry with lemon filling", "6.50", true],
    ["Fruit Sorbet", "Two scoops of seasonal fruit sorbet", "5.50", true],
  ] },
  { name: "Drinks", items: [
    ["House Lemonade", "Fresh lemon juice with sparkling water", "4.50", true],
    ["Iced Tea", "Black tea served with lemon and ice", "4.25", true],
    ["Espresso", "A double shot of house espresso", "3.50", true],
  ] },
] as const;

const ingredients = [
  { id: "seed-corn-chips", name: "Corn chips", unit: "kg", quantity: "8", lowStockThreshold: "2" },
  { id: "seed-cheddar", name: "Cheddar", unit: "kg", quantity: "6", lowStockThreshold: "1" },
  { id: "seed-tomato", name: "Tomatoes", unit: "kg", quantity: "12", lowStockThreshold: "3" },
  { id: "seed-lemon", name: "Lemons", unit: "kg", quantity: "5", lowStockThreshold: "1" },
];

const recipes = [
  { menuItemSeedId: "seed-nachos", ingredientSeedId: "seed-corn-chips", quantityRequired: "0.150" },
  { menuItemSeedId: "seed-nachos", ingredientSeedId: "seed-cheddar", quantityRequired: "0.050" },
  { menuItemSeedId: "seed-bruschetta", ingredientSeedId: "seed-tomato", quantityRequired: "0.100" },
  { menuItemSeedId: "seed-house-lemonade", ingredientSeedId: "seed-lemon", quantityRequired: "0.080" },
];

async function findOrCreate<T>(find: () => Promise<T | null>, create: () => Promise<T>) {
  const existing = await find();
  if (existing !== null) return { record: existing, created: 0 };

  try {
    return { record: await create(), created: 1 };
  } catch (error) {
    // Another seed run may have inserted this record since the lookup.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const concurrent = await find();
      if (concurrent !== null) return { record: concurrent, created: 0 };
    }
    throw error;
  }
}

function getSeededId(ids: ReadonlyMap<string, string>, seedId: string) {
  const id = ids.get(seedId);
  if (!id) throw new Error(`Missing seed record: ${seedId}`);
  return id;
}

async function seed() {
  requireSeedPermission();
  const credentials = getSeedCredentials();
  const counts = { users: 0, restaurants: 0, tables: 0, categories: 0, menuItems: 0, inventoryItems: 0, recipes: 0 };
  const adminEmail = credentials.admin.email.toLowerCase();
  const restaurantSeedId = "seed-restaurant";
  const existingRestaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantSeedId },
    select: { owner: { select: { email: true } } },
  });
  if (existingRestaurant && existingRestaurant.owner.email.toLowerCase() !== adminEmail) {
    throw new SeedConfigurationError("The seeded restaurant already belongs to a different admin.");
  }
  const userFields = { id: true, role: true } as const;

  const admin = await findOrCreate(
    () => prisma.user.findUnique({ where: { email: adminEmail }, select: userFields }),
    async () => prisma.user.create({
      data: {
        email: adminEmail,
        name: "Demo Admin",
        passwordHash: await hash(credentials.admin.password, 12),
        role: Role.ADMIN,
      },
      select: userFields,
    }),
  );
  if (admin.record.role !== Role.ADMIN) {
    throw new SeedConfigurationError("The seed admin email is already assigned to a customer.");
  }

  counts.users = admin.created;
  if (credentials.customer) {
    const { email, password } = credentials.customer;
    const customerEmail = email.toLowerCase();
    const customer = await findOrCreate(
      () => prisma.user.findUnique({ where: { email: customerEmail }, select: userFields }),
      async () => prisma.user.create({
        data: { email: customerEmail, name: "Demo Customer", passwordHash: await hash(password, 12), role: Role.CUSTOMER },
        select: userFields,
      }),
    );
    if (customer.record.role !== Role.CUSTOMER) {
      throw new SeedConfigurationError("The seed customer email is already assigned to an admin.");
    }
    counts.users += customer.created;
  }
  console.log(`Users ready (${counts.users} created).`);

  const restaurant = await findOrCreate(
    () => prisma.restaurant.findUnique({ where: { id: restaurantSeedId }, select: { id: true } }),
    () => prisma.restaurant.create({
      data: {
        id: restaurantSeedId,
        name: "The Corner Table",
        address: "12 Market Street",
        phone: "+1 202 555 0101",
        taxPercent: "8.50",
        ownerId: admin.record.id,
      },
      select: { id: true },
    }),
  );
  const restaurantId = restaurant.record.id;
  counts.restaurants = restaurant.created;
  console.log(`Restaurant ready (${counts.restaurants} created).`);

  for (let number = 1; number <= 6; number++) {
    const table = await findOrCreate(
      () => prisma.table.findUnique({
        where: { restaurantId_number: { restaurantId, number } },
        select: { id: true },
      }),
      () => prisma.table.create({
        data: { id: `seed-table-${number}`, restaurantId, number },
        select: { id: true },
      }),
    );
    counts.tables += table.created;
  }
  console.log(`Tables ready (${counts.tables} created).`);

  const categoryIds = new Map<string, string>();
  for (const [sortOrder, group] of menu.entries()) {
    const id = `seed-category-${sortOrder + 1}`;
    const category = await findOrCreate(
      () => prisma.category.findUnique({
        where: { restaurantId_id: { restaurantId, id } },
        select: { id: true },
      }),
      () => prisma.category.create({
        data: { id, restaurantId, name: group.name, sortOrder },
        select: { id: true },
      }),
    );
    categoryIds.set(group.name, category.record.id);
    counts.categories += category.created;
  }
  console.log(`Categories ready (${counts.categories} created).`);

  const menuItemIds = new Map<string, string>();
  for (const group of menu) {
    const categoryId = getSeededId(categoryIds, group.name);
    for (const [name, description, price, isVeg] of group.items) {
      const id = `seed-${name.toLowerCase().replaceAll(" ", "-")}`;
      const item = await findOrCreate(
        () => prisma.menuItem.findUnique({ where: { id, restaurantId }, select: { id: true } }),
        () => prisma.menuItem.create({
          data: { id, restaurantId, categoryId, name, description, price, isVeg },
          select: { id: true },
        }),
      );
      menuItemIds.set(id, item.record.id);
      counts.menuItems += item.created;
    }
  }
  console.log(`Menu items ready (${counts.menuItems} created).`);

  const inventory = await prisma.inventoryItem.createMany({
    data: ingredients.map((ingredient) => ({ ...ingredient, restaurantId })),
    skipDuplicates: true,
  });
  const inventoryItems = await prisma.inventoryItem.findMany({
    where: { restaurantId, id: { in: ingredients.map(({ id }) => id) } },
    select: { id: true },
  });
  const inventoryItemIds = new Map(inventoryItems.map(({ id }) => [id, id]));
  counts.inventoryItems = inventory.count;
  console.log(`Inventory items ready (${counts.inventoryItems} created).`);

  const recipeBatch = await prisma.recipe.createMany({
    data: recipes.map(({ menuItemSeedId, ingredientSeedId, quantityRequired }) => ({
      menuItemId: getSeededId(menuItemIds, menuItemSeedId),
      inventoryItemId: getSeededId(inventoryItemIds, ingredientSeedId),
      quantityRequired,
    })),
    skipDuplicates: true,
  });
  counts.recipes = recipeBatch.count;
  console.log(`Recipes ready (${counts.recipes} created).`);

  console.log("Seed complete. Records created:", counts);
}

try {
  await seed();
} catch (error) {
  console.error(error instanceof SeedConfigurationError ? error.message : "Restaurant seed failed.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
