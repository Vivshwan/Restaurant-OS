import "dotenv/config";
import type { PrismaClient } from "../src/generated/prisma/client";
import { requireSeedPermission, SeedConfigurationError } from "./seed-safety";

const restaurantName = "The Corner Table";
const categories = ["Pizzas", "Drinks", "Garlic Breads", "Combos"] as const;
type CategoryName = (typeof categories)[number];

const priceTable = [
  ["Margherita", 169, 249, 369, true],
  ["Veg Supreme", 199, 299, 429, true],
  ["Paneer Tikka", 219, 329, 459, true],
  ["Double Cheese", 229, 349, 479, true],
  ["Pepperoni", 229, 349, 479, false],
  ["Chicken Tikka", 259, 399, 549, false],
  ["BBQ Chicken", 259, 399, 549, false],
] as const;

const drinks = [
  ["Cola", 59, 89],
  ["Orange Soda", 59, 89],
  ["Lemon Iced Tea", 79, 109],
  ["Cold Coffee", 99, 139],
] as const;

const groups = {
  Crust: {
    selectionType: "SINGLE", isRequired: true, minSelect: 1, maxSelect: 1, isVeg: true,
    options: [["Classic Hand Tossed", 0], ["Thin Crust", 0], ["Cheese Burst", 60]],
  },
  "Veg extras": {
    selectionType: "MULTIPLE", isRequired: false, minSelect: 0, maxSelect: 4, isVeg: true,
    options: [["Extra cheese", 45], ["Onion", 25], ["Capsicum", 25], ["Black olives", 35], ["Jalapeños", 30], ["Sweet corn", 30]],
  },
  "Non-veg extras": {
    selectionType: "MULTIPLE", isRequired: false, minSelect: 0, maxSelect: 3, isVeg: false,
    options: [["Chicken chunks", 70], ["Pepperoni", 70], ["Chicken sausage", 60]],
  },
  Dips: {
    selectionType: "MULTIPLE", isRequired: false, minSelect: 0, maxSelect: 3, isVeg: true,
    options: [["Garlic dip", 20], ["Cheesy dip", 25], ["Peri-peri dip", 20]],
  },
  "Drink choice": {
    selectionType: "SINGLE", isRequired: true, minSelect: 1, maxSelect: 1, isVeg: true,
    options: [["Cola", 0], ["Orange Soda", 0], ["Lemon Iced Tea", 0]],
  },
} as const;

type GroupName = keyof typeof groups;
type Size = { name: string; price: number; costPrice?: number; portionFactor: number; isDefault: boolean };
type Product = {
  name: string;
  category: CategoryName;
  price: number;
  description: string;
  isVeg: boolean;
  aliases?: string[];
  updateDescription?: boolean;
  badge?: string;
  sizes?: Size[];
  groupNames?: GroupName[];
};

const products: Product[] = [
  ...priceTable.map(([name, regular, medium, large, isVeg]): Product => ({
    name, category: "Pizzas", price: medium, isVeg,
    aliases: [`${name} Pizza`], description: `${name} pizza`,
    sizes: [
      { name: "Regular (7 inch)", price: regular, costPrice: regular * 0.4, portionFactor: 1, isDefault: false },
      { name: "Medium (10 inch)", price: medium, costPrice: medium * 0.4, portionFactor: 1.8, isDefault: true },
      { name: "Large (12 inch)", price: large, costPrice: large * 0.4, portionFactor: 2.6, isDefault: false },
    ],
    groupNames: isVeg ? ["Crust", "Veg extras", "Dips"] : ["Crust", "Veg extras", "Non-veg extras", "Dips"],
  })),
  ...drinks.map(([name, small, large]): Product => ({
    name, category: "Drinks", price: small, isVeg: true, description: name,
    sizes: [
      { name: "Small (250 ml)", price: small, portionFactor: 1, isDefault: true },
      { name: "Large (500 ml)", price: large, portionFactor: 1, isDefault: false },
    ],
  })),
  { name: "Fresh Lime Soda", category: "Drinks", price: 69, isVeg: true, description: "Fresh lime soda" },
  {
    name: "Classic Garlic Bread", category: "Garlic Breads", aliases: ["Garlic Bread"], price: 99, isVeg: true,
    description: "Toasted bread with garlic butter", updateDescription: true, groupNames: ["Dips"],
  },
  {
    name: "Cheesy Garlic Bread", category: "Garlic Breads", price: 139, isVeg: true, badge: "Bestseller",
    description: "Garlic bread topped with melted cheese", updateDescription: true, groupNames: ["Dips"],
  },
  {
    name: "Stuffed Garlic Bread", category: "Garlic Breads", price: 169, isVeg: true,
    description: "Garlic bread filled with cheese and corn", updateDescription: true, groupNames: ["Dips"],
  },
  {
    name: "Margherita and Cola", category: "Combos", price: 279, isVeg: true,
    description: "Margherita pizza with a cold cola", updateDescription: true, groupNames: ["Drink choice"],
  },
  {
    name: "Margherita and Garlic Bread", category: "Combos", price: 329, isVeg: true,
    description: "Margherita pizza with garlic bread", updateDescription: true, groupNames: ["Drink choice"],
  },
  {
    name: "Margherita, Fries and Cola", category: "Combos", price: 379, isVeg: true,
    description: "Pizza, fries and a cold drink", updateDescription: true, groupNames: ["Drink choice"],
  },
];

const normalize = (name: string) => name.trim().normalize("NFC").toLowerCase();
const slug = (name: string) => normalize(name).normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function matchName<T extends { name: string }>(rows: T[], name: string, aliases: string[] = []): T | undefined {
  const names = new Set([name, ...aliases].map(normalize));
  const matches = rows.filter((row) => names.has(normalize(row.name)));
  if (matches.length > 1) throw new SeedConfigurationError(`Multiple records match "${name}". Resolve the duplicate before seeding.`);
  return matches[0];
}

type Result = "Created" | "Updated" | "Skipped";
const results: Record<string, Record<Result, number>> = {};

function record(entity: string, result: Result, name: string) {
  const counts = (results[entity] ??= { Created: 0, Updated: 0, Skipped: 0 });
  counts[result]++;
  if (result !== "Skipped") console.log(`${result} ${entity}: ${name}`);
}

async function seed(db: PrismaClient) {
  const restaurants = await db.restaurant.findMany({
    where: { name: { equals: restaurantName, mode: "insensitive" } }, select: { id: true }, take: 2,
  });
  if (restaurants.length !== 1) throw new SeedConfigurationError(`Expected one restaurant named "${restaurantName}".`);
  const [{ id: restaurantId }] = restaurants;
  const stableId = (kind: string, ...names: string[]) => ["choices", restaurantId, kind, ...names.map(slug)].join(":");
  const scope = { restaurantId };

  const existingCategories = await db.category.findMany({ where: scope });
  const existingItems = await db.menuItem.findMany({
    where: scope,
    include: { variants: true, modifierGroups: { include: { group: { include: { options: true } } } } },
  });
  const existingGroups = await db.modifierGroup.findMany({
    where: scope,
    include: { options: true, menuItems: { select: { menuItem: { select: { name: true, isVeg: true } } } } },
  });

  // Resolve the complete catalog and surface conflicts before writing.
  const categoryPlan = categories.map((name) => ({ name, current: matchName(existingCategories, name) }));
  const productPlan = products.map((product) => {
    const current = matchName(existingItems, product.name, product.aliases);
    if (current?.isArchived) throw new SeedConfigurationError(`"${current.name}" is archived. Restore it before seeding.`);
    if (current?.variants.length && !product.sizes) {
      throw new SeedConfigurationError(`"${current.name}" already has sizes and is listed as a fixed-price item.`);
    }
    const sizes = product.sizes?.map((size) => ({
      ...size, current: matchName(current?.variants ?? [], size.name, [size.name.split(" (")[0]]),
    })) ?? [];
    return { product, current, sizes };
  });
  const plannedDiet = new Map(productPlan.flatMap(({ current, product }) => current ? [[current.id, product.isVeg] as const] : []));
  const groupPlan = (Object.entries(groups) as [GroupName, (typeof groups)[GroupName]][]).map(([name, group]) => {
    const current = matchName(existingGroups, name);
    const options = group.options.map(([optionName, priceDelta]) => ({
      name: optionName, priceDelta, current: matchName(current?.options ?? [], optionName),
    }));
    const managedOptionIds = new Set(options.flatMap(({ current: option }) => option ? [option.id] : []));
    const containsNonVeg = !group.isVeg || Boolean(current?.options.some(({ id, isVeg }) => !managedOptionIds.has(id) && !isVeg));
    if (containsNonVeg && (productPlan.some(({ product }) => product.isVeg && product.groupNames?.includes(name)) ||
      current?.menuItems.some(({ menuItem }) => menuItem.isVeg))) {
      throw new SeedConfigurationError(`"${name}" contains non-veg options and cannot be used for vegetarian items.`);
    }
    return { name, group, current, options, containsNonVeg };
  });
  const groupDiet = new Map(groupPlan.flatMap(({ current, containsNonVeg }) => current ? [[current.id, containsNonVeg] as const] : []));
  for (const item of existingItems) {
    if (!plannedDiet.get(item.id)) continue;
    if (item.modifierGroups.some(({ group }) => groupDiet.get(group.id) ?? group.options.some(({ isVeg }) => !isVeg))) {
      throw new SeedConfigurationError(`"${item.name}" has a group with non-veg options and cannot be seeded as vegetarian.`);
    }
  }

  const categoryIds = new Map<CategoryName, string>();
  let nextSortOrder = Math.max(-1, ...existingCategories.map(({ sortOrder }) => sortOrder)) + 1;
  for (const { name, current } of categoryPlan) {
    if (current?.isArchived) throw new SeedConfigurationError(`Category "${name}" is archived. Restore it before seeding.`);
  }
  for (const { name, current } of categoryPlan) {
    const id = current?.id ?? stableId("category", name);
    if (!current) {
      await db.category.upsert({ where: { id }, create: { id, ...scope, name, sortOrder: nextSortOrder++ }, update: {} });
    }
    categoryIds.set(name, id);
    record("category", current ? "Skipped" : "Created", name);
  }

  const groupIds = new Map<GroupName, string>();
  for (const [sortOrder, { name, group, current, options }] of groupPlan.entries()) {
    const id = current?.id ?? stableId("group", name);
    const data = { name, selectionType: group.selectionType, isRequired: group.isRequired, minSelect: group.minSelect, maxSelect: group.maxSelect, sortOrder };
    const unchanged = current && Object.entries(data).every(([key, value]) => current[key as keyof typeof data] === value);
    if (!unchanged) await db.modifierGroup.upsert({ where: { id }, create: { id, ...scope, ...data }, update: data });
    groupIds.set(name, id);
    record("group", unchanged ? "Skipped" : current ? "Updated" : "Created", name);

    for (const [order, option] of options.entries()) {
      const optionId = option.current?.id ?? stableId("option", name, option.name);
      const data = { name: option.name, priceDelta: option.priceDelta, isVeg: group.isVeg, sortOrder: order };
      const saved = option.current;
      const unchanged = saved && saved.name === data.name && saved.priceDelta.equals(data.priceDelta) &&
        saved.isVeg === data.isVeg && saved.sortOrder === order;
      if (!unchanged) await db.modifierOption.upsert({ where: { id: optionId }, create: { id: optionId, groupId: id, ...data }, update: data });
      record("option", unchanged ? "Skipped" : saved ? "Updated" : "Created", `${name} / ${option.name}`);
    }
  }

  for (const { product, current, sizes } of productPlan) {
    const id = current?.id ?? stableId("item", product.name);
    const categoryId = categoryIds.get(product.category)!;
    const name = product.name === "Classic Garlic Bread" ? product.name : current?.name ?? product.name;
    const description = product.updateDescription ? product.description : current?.description ?? product.description;
    const data = { categoryId, name, description, price: product.price, isVeg: product.isVeg, badge: product.badge ?? current?.badge ?? null };
    const unchanged = current && current.categoryId === categoryId && current.name === name && current.description === description &&
      current.price.equals(data.price) && current.isVeg === data.isVeg && current.badge === data.badge;
    if (!unchanged) {
      await db.menuItem.upsert({ where: { id }, create: { id, ...scope, ...data }, update: data });
    }
    record("item", unchanged ? "Skipped" : current ? "Updated" : "Created", name);

    const orderedSizes = sizes.map((size, sortOrder) => ({ ...size, sortOrder }))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
    for (const { sortOrder, ...size } of orderedSizes) {
      const variantId = size.current?.id ?? stableId("size", product.name, size.name);
      const costPrice = size.costPrice?.toFixed(2);
      const saved = size.current;
      const unchanged = saved && saved.name === size.name && saved.price.equals(size.price) && saved.portionFactor.equals(size.portionFactor) &&
        saved.isDefault === size.isDefault && saved.sortOrder === sortOrder &&
        (costPrice === undefined || saved.costPrice?.equals(costPrice));
      if (!unchanged) {
        const data = { name: size.name, price: size.price, costPrice, portionFactor: size.portionFactor, isDefault: size.isDefault, sortOrder };
        const upsert = db.menuItemVariant.upsert({ where: { id: variantId }, create: { id: variantId, menuItemId: id, ...data }, update: data });
        // Switch defaults atomically when a previous default must be cleared first.
        if (size.isDefault) {
          await db.$transaction([
            db.menuItemVariant.updateMany({ where: { menuItemId: id, id: { not: variantId }, isDefault: true }, data: { isDefault: false } }),
            upsert,
          ]);
        } else {
          await upsert;
        }
      }
      record("variant", unchanged ? "Skipped" : saved ? "Updated" : "Created", `${name} / ${size.name}`);
    }

    // A prior default's database trigger can override the first price write.
    if (sizes.length && !unchanged) {
      await db.menuItem.updateMany({ where: { id, ...scope, price: { not: product.price } }, data: { price: product.price } });
    }
    for (const [sortOrder, groupName] of (product.groupNames ?? []).entries()) {
      const groupId = groupIds.get(groupName)!;
      const saved = current?.modifierGroups.find((link) => link.groupId === groupId);
      if (saved?.sortOrder !== sortOrder) {
        const key = { menuItemId: id, groupId };
        await db.menuItemModifierGroup.upsert({
          where: { menuItemId_groupId: key }, create: { ...key, sortOrder }, update: { sortOrder },
        });
      }
      record("attachment", saved?.sortOrder === sortOrder ? "Skipped" : saved ? "Updated" : "Created", `${name} / ${groupName}`);
    }
  }
}

async function main() {
  requireSeedPermission();
  if (!process.env.DATABASE_URL) throw new SeedConfigurationError("DATABASE_URL must point to the target restaurant database.");
  const { prisma } = await import("../src/lib/prisma");
  try {
    await seed(prisma);
  } finally {
    await prisma.$disconnect();
    if (Object.keys(results).length) console.table(results);
  }
}

main().catch((error: unknown) => {
  if (error instanceof SeedConfigurationError) {
    console.error(error.message);
  } else {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    console.error(`Choices seed stopped${typeof code === "string" && /^P\d{4}$/.test(code) ? ` (${code})` : ""}. Review the completed writes and rerun to resume.`);
  }
  process.exitCode = 1;
});
