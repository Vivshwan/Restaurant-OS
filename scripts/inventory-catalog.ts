import type { InventoryBaseUnit } from "../src/lib/inventory-units";

export const ingredients = [
  // Name, base unit, category, opening stock, reorder level, reorder quantity, rupees per base unit.
  ["Tomato", "g", "Produce", 15000, 3000, 10000, "0.04"],
  ["Onion", "g", "Produce", 12000, 3000, 10000, "0.035"],
  ["Capsicum", "g", "Produce", 6000, 1500, 5000, "0.06"],
  ["Mushroom", "g", "Produce", 5000, 1500, 4000, "0.22"],
  ["Fresh basil", "g", "Produce", 600, 150, 500, "0.40"],
  ["Garlic", "g", "Produce", 2500, 500, 2000, "0.15"],
  ["Lemon", "pcs", "Produce", 80, 20, 60, "6"],
  ["Lettuce", "g", "Produce", 3000, 800, 3000, "0.08"],
  ["Salad greens", "g", "Produce", 2500, 600, 2000, "0.30"],
  ["Seasonal vegetables", "g", "Produce", 8000, 2000, 6000, "0.07"],
  ["Jalapeño", "g", "Produce", 1200, 300, 1000, "0.25"],
  ["Black olives", "g", "Produce", 2000, 500, 1500, "0.50"],
  ["Sweet corn", "g", "Produce", 4000, 1000, 3000, "0.12"],
  ["Mozzarella", "g", "Dairy", 25000, 6000, 15000, "0.38"],
  ["Cheddar", "g", "Dairy", 6000, 1500, 4000, "0.45"],
  ["Butter", "g", "Dairy", 5000, 1200, 4000, "0.52"],
  ["Parmesan", "g", "Dairy", 2000, 500, 1500, "0.90"],
  ["Milk", "ml", "Dairy", 12000, 3000, 10000, "0.06"],
  ["Vanilla ice cream", "g", "Dairy", 8000, 2000, 6000, "0.22"],
  ["Chicken breast", "g", "Meat \u0026 seafood", 15000, 4000, 10000, "0.24"],
  ["Chicken wings", "g", "Meat \u0026 seafood", 10000, 3000, 8000, "0.22"],
  ["Salmon fillet", "g", "Meat \u0026 seafood", 5000, 1500, 4000, "1.20"],
  ["Pepperoni", "g", "Meat \u0026 seafood", 3000, 800, 2000, "0.80"],
  ["Chicken sausage", "g", "Meat \u0026 seafood", 2500, 700, 2000, "0.45"],
  ["Pizza dough", "g", "Bakery \u0026 dry goods", 45000, 10000, 30000, "0.06"],
  ["Bread slices", "pcs", "Bakery \u0026 dry goods", 300, 80, 200, "6"],
  ["Burger bun", "pcs", "Bakery \u0026 dry goods", 80, 20, 60, "12"],
  ["Tortilla chips", "g", "Bakery \u0026 dry goods", 5000, 1500, 4000, "0.28"],
  ["Black beans", "g", "Bakery \u0026 dry goods", 3000, 800, 2500, "0.15"],
  ["Arborio rice", "g", "Bakery \u0026 dry goods", 5000, 1500, 4000, "0.25"],
  ["Mixed grains", "g", "Bakery \u0026 dry goods", 4000, 1000, 3000, "0.30"],
  ["Brownie square", "pcs", "Prepared items", 60, 15, 40, "30"],
  ["Tart shell", "pcs", "Prepared items", 40, 10, 30, "18"],
  ["Lemon curd", "g", "Prepared items", 2500, 600, 2000, "0.30"],
  ["Frozen fries", "g", "Frozen", 10000, 3000, 8000, "0.16"],
  ["Fruit sorbet", "g", "Frozen", 6000, 1500, 4000, "0.30"],
  ["Pizza sauce", "g", "Sauces \u0026 condiments", 8000, 2000, 6000, "0.12"],
  ["BBQ sauce", "g", "Sauces \u0026 condiments", 4000, 1000, 3000, "0.18"],
  ["House sauce", "g", "Sauces \u0026 condiments", 3000, 800, 2500, "0.20"],
  ["Salsa", "g", "Sauces \u0026 condiments", 3000, 800, 2500, "0.15"],
  ["Tikka marinade", "g", "Sauces \u0026 condiments", 2000, 500, 1500, "0.25"],
  ["Herbed dressing", "ml", "Sauces \u0026 condiments", 2000, 500, 1500, "0.25"],
  ["Garlic dip", "g", "Sauces \u0026 condiments", 3000, 800, 2500, "0.22"],
  ["Cheese dip", "g", "Sauces \u0026 condiments", 3000, 800, 2500, "0.25"],
  ["Peri-peri dip", "g", "Sauces \u0026 condiments", 3000, 800, 2500, "0.22"],
  ["Chocolate sauce", "ml", "Sauces \u0026 condiments", 2000, 500, 1500, "0.25"],
  ["Sugar syrup", "ml", "Sauces \u0026 condiments", 4000, 1000, 3000, "0.08"],
  ["Vegetable stock", "ml", "Sauces \u0026 condiments", 12000, 3000, 10000, "0.04"],
  ["Olive oil", "ml", "Oils", 5000, 1000, 4000, "0.60"],
  ["Cooking oil", "ml", "Oils", 15000, 3000, 10000, "0.14"],
  ["Cola", "ml", "Beverages", 24000, 6000, 18000, "0.06"],
  ["Sparkling water", "ml", "Beverages", 24000, 6000, 18000, "0.03"],
  ["Espresso beans", "g", "Beverages", 3000, 800, 2000, "1.60"],
  ["Black tea leaves", "g", "Beverages", 1000, 250, 800, "0.50"],
] as const satisfies readonly (readonly [string, InventoryBaseUnit, string, number, number, number, string])[];

type IngredientName = typeof ingredients[number][0];
type IngredientQuantities = Partial<Record<IngredientName, number>>;

export const recipes: Record<string, IngredientQuantities> = {
  "Bruschetta": { "Bread slices": 4, "Tomato": 100, "Fresh basil": 3, "Olive oil": 10, "Garlic": 3 },
  "Crispy Wings": { "Chicken wings": 300, "BBQ sauce": 30, "Cooking oil": 30 },
  "Nachos": { "Tortilla chips": 120, "Black beans": 50, "Cheddar": 50, "Salsa": 50, "Onion": 15 },
  "Chicken Burger": { "Burger bun": 1, "Chicken breast": 150, "Lettuce": 25, "Tomato": 30, "House sauce": 25, "Cooking oil": 10 },
  "Garden Bowl": { "Seasonal vegetables": 180, "Mixed grains": 80, "Salad greens": 40, "Herbed dressing": 30 },
  "Grilled Salmon": { "Salmon fillet": 180, "Lemon": 0.5, "Salad greens": 60, "Seasonal vegetables": 100, "Olive oil": 10, "Butter": 10 },
  "Mushroom Risotto": { "Arborio rice": 90, "Mushroom": 100, "Butter": 15, "Parmesan": 20, "Onion": 20, "Garlic": 3, "Vegetable stock": 300 },
  "Chocolate Brownie": { "Brownie square": 1, "Vanilla ice cream": 60, "Chocolate sauce": 15 },
  "Fruit Sorbet": { "Fruit sorbet": 150 },
  "Lemon Tart": { "Tart shell": 1, "Lemon curd": 80 },
  "Cola": { "Cola": 250 },
  "Cold Coffee": { "Espresso beans": 18, "Milk": 200, "Sugar syrup": 20 },
  "Espresso": { "Espresso beans": 18 },
  "House Lemonade": { "Lemon": 1.5, "Sparkling water": 200, "Sugar syrup": 30 },
  "Iced Tea": { "Black tea leaves": 4, "Lemon": 0.5, "Sugar syrup": 25 },
  "Margherita Pizza": { "Pizza dough": 150, "Pizza sauce": 50, "Mozzarella": 100, "Fresh basil": 3, "Olive oil": 5 },
  "Pepperoni": { "Pizza dough": 150, "Pizza sauce": 50, "Mozzarella": 90, "Pepperoni": 40 },
  "BBQ Chicken": { "Pizza dough": 150, "BBQ sauce": 40, "Mozzarella": 90, "Chicken breast": 70, "Onion": 20 },
  "Chicken Tikka": { "Pizza dough": 150, "Pizza sauce": 40, "Mozzarella": 90, "Chicken breast": 70, "Tikka marinade": 12, "Onion": 20, "Capsicum": 20 },
  "Veg Supreme": { "Pizza dough": 150, "Pizza sauce": 50, "Mozzarella": 90, "Capsicum": 25, "Onion": 25, "Black olives": 15, "Sweet corn": 20, "Mushroom": 20 },
  "Classic Garlic Bread": { "Bread slices": 4, "Butter": 20, "Garlic": 6 },
  "Stuffed Garlic Bread": { "Bread slices": 4, "Butter": 20, "Garlic": 6, "Mozzarella": 50, "Sweet corn": 30 },
};

export const comboRecipes: Record<string, IngredientQuantities> = {
  "Margherita, Fries and Cola": { "Frozen fries": 150, "Cooking oil": 15 },
};

const pizza = { dish: "Margherita Pizza", variant: "Regular" };
const cola = { dish: "Cola", variant: "Small" };
export const combos = {
  "Margherita and Cola": [pizza, cola],
  "Margherita and Garlic Bread": [pizza, { dish: "Classic Garlic Bread" }],
  "Margherita, Fries and Cola": [pizza, cola],
} satisfies Record<string, { dish: string; variant?: string }[]>;

export const modifierIngredients: Record<string, {
  ingredients: IngredientQuantities;
  scalesWithVariant?: boolean;
}> = {
  "Cheese Burst": { ingredients: { Mozzarella: 60 }, scalesWithVariant: true },
  "Extra cheese": { ingredients: { Mozzarella: 40 }, scalesWithVariant: true },
  Onion: { ingredients: { Onion: 20 } },
  Capsicum: { ingredients: { Capsicum: 20 } },
  "Black olives": { ingredients: { "Black olives": 15 } },
  "Jalapeños": { ingredients: { "Jalapeño": 15 } },
  "Sweet corn": { ingredients: { "Sweet corn": 20 } },
  "Chicken chunks": { ingredients: { "Chicken breast": 50 } },
  Pepperoni: { ingredients: { Pepperoni: 30 } },
  "Chicken sausage": { ingredients: { "Chicken sausage": 30 } },
  "Garlic dip": { ingredients: { "Garlic dip": 30 } },
  "Cheesy dip": { ingredients: { "Cheese dip": 30 } },
  "Peri-peri dip": { ingredients: { "Peri-peri dip": 30 } },
  "Classic Hand Tossed": { ingredients: {} },
  "Thin Crust": { ingredients: {} },
};
