import { z } from "zod";
import type { PrismaClient } from "../src/generated/prisma/client";
import { SeedConfigurationError } from "../prisma/seed-safety";
import { comboRecipes, combos, ingredients, modifierIngredients, recipes } from "./inventory-catalog";
import aliasesJson from "./inventory-aliases.json";

const aliasList = z.record(z.string(), z.array(z.string().trim().min(1)));
const aliasesSchema = z.object({ dishes: aliasList, modifierOptions: aliasList });
const normalize = (name: string) => name.trim().normalize("NFC").toLowerCase();
const variantMatches = (name: string, size: string) => {
  const normalized = normalize(name);
  const prefix = normalize(size);
  return normalized === prefix || normalized.startsWith(`${prefix} `) || normalized.startsWith(`${prefix}(`);
};

function nameMatches<T extends { name: string }>(rows: T[], name: string, aliases: string[] = []) {
  const names = new Set([name, ...aliases].map(normalize));
  return rows.filter((row) => names.has(normalize(row.name)));
}

export async function inventoryPlan(db: PrismaClient, restaurantId?: string) {
  const parsedAliases = aliasesSchema.safeParse(aliasesJson);
  if (!parsedAliases.success) throw new SeedConfigurationError("Check the format of scripts/inventory-aliases.json.");
  const aliases = parsedAliases.data;
  const restaurants = await db.restaurant.findMany({
    where: { id: restaurantId }, select: { id: true, name: true }, take: 2,
  });
  if (restaurants.length !== 1) {
    throw new SeedConfigurationError("Expected one restaurant. Select an existing restaurant with --restaurant-id=<id>.");
  }
  const restaurant = restaurants[0];
  const dishes = await db.menuItem.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true, name: true, isArchived: true, category: { select: { isArchived: true } },
      variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true, portionFactor: true } },
    },
  });
  const allOptions = await db.modifierOption.findMany({
    where: { group: { restaurantId: restaurant.id } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, isArchived: true, group: { select: { name: true, isArchived: true } } },
  });
  const activeDishes = dishes.filter((dish) => !dish.isArchived && !dish.category.isArchived);
  const activeOptions = allOptions.filter((option) => !option.isArchived && !option.group.isArchived);
  const matchedDishes = new Map<string, typeof dishes[number]>();
  const warnings: string[] = [];
  const blockers: string[] = [];
  const dishKeys = [...Object.keys(recipes), ...Object.keys(combos)];
  for (const key of dishKeys) {
    const matches = nameMatches(activeDishes, key, aliases.dishes[key]);
    if (matches.length > 1) blockers.push(`Multiple active dishes match "${key}". Review its aliases.`);
    if (matches.length !== 1) continue;
    const [dish] = matches;
    if ([...matchedDishes.values()].some(({ id }) => id === dish.id)) {
      blockers.push(`"${dish.name}" matched more than one seed dish. Review its aliases.`);
      continue;
    }
    matchedDishes.set(key, dish);
    if (dish.variants.length && !dish.variants.some(({ portionFactor }) => portionFactor.eq(1))) {
      warnings.push(`${dish.name} has variants but no portionFactor of 1. Verify its base portion before using inventory deduction.`);
    }
  }
  for (const [key, expected] of [["Cola", "2.0"], ["Cold Coffee", "1.6"]] as const) {
    const dish = matchedDishes.get(key);
    if (!dish) continue;
    for (const variant of dish.variants) {
      if (variantMatches(variant.name, "Large") && !variant.portionFactor.eq(expected)) {
        warnings.push(`${dish.name} / ${variant.name} is ${variant.portionFactor}. Proposed portionFactor is ${expected}.`);
      }
    }
  }

  const componentRows: { menuItemId: string; componentMenuItemId: string; componentVariantId: string | null }[] = [];
  const completeComboIds = new Set<string>();
  for (const [key, components] of Object.entries(combos)) {
    const combo = matchedDishes.get(key);
    if (!combo) continue;
    const rows = components.flatMap(({ dish, variant }: { dish: string; variant?: string }) => {
      const component = matchedDishes.get(dish);
      if (!component || component.id === combo.id) {
        warnings.push(`${combo.name} requires a distinct matched component for "${dish}".`);
        return [];
      }
      const candidates = component.variants.filter((size) => size.portionFactor.eq(1) && (!variant || variantMatches(size.name, variant)));
      if ((variant || component.variants.length > 0) && candidates.length !== 1) {
        warnings.push(`${combo.name} requires one factor-1 ${variant ?? "base"} variant for "${component.name}".`);
        return [];
      }
      return [{ menuItemId: combo.id, componentMenuItemId: component.id, componentVariantId: candidates[0]?.id ?? null }];
    });
    if (rows.length === components.length) {
      componentRows.push(...rows);
      completeComboIds.add(combo.id);
    } else {
      warnings.push(`Skipped all seed mappings for incomplete combo "${combo.name}".`);
    }
  }

  const matchedOptions = new Map<string, typeof allOptions>();
  const optionKeysById = new Map<string, string>();
  const optionRows = Object.entries(modifierIngredients).flatMap(([key, { ingredients, scalesWithVariant }]) => {
    const matches = nameMatches(activeOptions, key, aliases.modifierOptions[key]);
    if (matches.length) matchedOptions.set(key, matches);
    return matches.flatMap((option) => {
      const previousKey = optionKeysById.get(option.id);
      if (previousKey) {
        blockers.push(`${option.group.name} / ${option.name} matches both "${previousKey}" and "${key}". Review its aliases.`);
        return [];
      }
      optionKeysById.set(option.id, key);
      return Object.entries(ingredients).map(([ingredient, quantity]) => ({
        option, ingredient, quantity, scalesWithVariant: scalesWithVariant ?? false,
      }));
    });
  });

  const recipeRows = Object.entries({ ...recipes, ...comboRecipes }).flatMap(([dishName, quantities]) => {
    const dish = matchedDishes.get(dishName);
    if (!dish || (dishName in combos && !completeComboIds.has(dish.id))) return [];
    return Object.entries(quantities).map(([ingredient, quantity]) => ({ dish, ingredient, quantity }));
  });
  const coveredDishIds = new Set([...recipeRows.map(({ dish }) => dish.id), ...completeComboIds]);
  const existingIngredients = await db.inventoryItem.findMany({
    where: { restaurantId: restaurant.id, name: { in: ingredients.map(([name]) => name) } },
    select: { id: true, name: true, unit: true, quantity: true },
  });
  const totals = await db.stockMovement.groupBy({
    by: ["inventoryItemId"], where: { inventoryItemId: { in: existingIngredients.map(({ id }) => id) } },
    _sum: { quantityChange: true },
  });
  const balances = new Map(totals.map((entry) => [entry.inventoryItemId, entry._sum.quantityChange]));
  const existingByName = new Map(existingIngredients.map((item) => [item.name, item]));
  for (const [name, unit] of ingredients) {
    const item = existingByName.get(name);
    if (!item) continue;
    if (item.unit !== unit) blockers.push(`${name} uses "${item.unit}" and must use "${unit}". Reconcile legacy inventory before seeding.`);
    if (!item.quantity.eq(balances.get(item.id) ?? 0)) {
      blockers.push(`${name} has a stock balance that differs from its movement total. Reconcile legacy inventory before seeding.`);
    }
  }
  return {
    restaurant, matchedDishes, dishKeys, dishes, coveredDishIds, matchedOptions, allOptions,
    optionKeysById, recipeRows, componentRows, optionRows, warnings, blockers, existingByName,
  };
}

export function printInventoryPlan(plan: Awaited<ReturnType<typeof inventoryPlan>>) {
  const { restaurant, matchedDishes, dishKeys, dishes, coveredDishIds, matchedOptions, allOptions,
    optionKeysById, recipeRows, componentRows, optionRows, warnings, blockers, existingByName } = plan;
  const list = (title: string, entries: string[]) => {
    console.log(`\n${title}`);
    for (const value of entries.length ? entries : ["(none)"]) console.log(`  ${value}`);
  };
  console.log(`Restaurant — ${restaurant.name}`);
  list("Dishes matched and variant portion factors", [...matchedDishes].map(([key, dish]) =>
    `${key === dish.name ? key : `${key} → ${dish.name}`}: ${dish.variants.map((variant) =>
      `${variant.name} × ${variant.portionFactor}`).join(", ") || "no variants (base × 1)"}`,
  ));
  list("Menu dishes with no seed recipe or complete combo", dishes.filter(({ id }) => !coveredDishIds.has(id))
    .map((dish) => `${dish.name}${dish.isArchived || dish.category.isArchived ? " (archived)" : ""}`));
  list("Seed dishes with no match", dishKeys.filter((key) => !matchedDishes.has(key)));
  list("Modifier options matched", [...matchedOptions].flatMap(([key, options]) => options.map((option) =>
    `${option.group.name} / ${option.name}${option.name === key ? "" : ` → ${key}`}${Object.keys(modifierIngredients[key].ingredients).length ? "" : " (no additional ingredients)"}`,
  )));
  list("Seed modifier options with no match", Object.keys(modifierIngredients).filter((key) => !matchedOptions.has(key)));
  list("Existing modifier options with no seed mapping", allOptions.filter(({ id }) => !optionKeysById.has(id))
    .map((option) => `${option.group.name} / ${option.name}${option.isArchived || option.group.isArchived ? " (archived)" : ""}`));
  if (warnings.length) list("Review before using deduction", warnings);
  if (blockers.length) list("Seed would stop before writing", blockers);
  console.table({
    ingredients: ingredients.length,
    openingRestocks: ingredients.length - existingByName.size,
    recipeRows: recipeRows.length,
    modifierIngredientRows: optionRows.length,
    comboComponentRows: componentRows.length,
  });
}
