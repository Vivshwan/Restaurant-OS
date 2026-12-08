import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cartLineKey, createCartStore, type CartItem } from "@/store/cart";

const storage = new Map<string, string>();
const pizza: CartItem = {
  menuItemId: "pizza", name: "Margherita", variantId: "large", variantName: "Large", unitPrice: 240, quantity: 1, note: "",
  options: [{ id: "crust", name: "Cheese Burst" }, { id: "extra", name: "Jalapeños" }],
};

beforeEach(() => {
  storage.clear();
  vi.stubGlobal("window", { localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  } });
});
afterEach(() => vi.unstubAllGlobals());

test("merges reversed option order while keeping different sizes and options independently editable", async () => {
  const cart = createCartStore("table").getState();
  expect(cart.saveLine(pizza)).toBeNull();
  expect(cart.saveLine({ ...pizza, options: [...(pizza.options ?? [])].reverse() })).toBeNull();
  const regular = { ...pizza, variantId: "regular" };
  expect(cart.saveLine(regular)).toBeNull();
  const key = cartLineKey(pizza);
  expect(cart.saveLine({ ...pizza, quantity: 2, options: pizza.options?.slice(0, 1), note: "Well done" }, key)).toBeNull();
  const loaded = createCartStore("table");
  await loaded.persist.rehydrate();
  expect(loaded.getState().items).toMatchObject([
    { variantId: "large", quantity: 2, options: [{ id: "crust" }], note: "Well done" },
    { variantId: "regular", quantity: 1, options: [{ id: "crust" }, { id: "extra" }] },
  ]);
  loaded.getState().removeItem(cartLineKey(regular));
  expect(loaded.getState().items).toHaveLength(1);
});

test("hydrates legacy base-price lines and preserves their notes on direct add", async () => {
  const bread = { menuItemId: "bread", name: "Garlic Bread", unitPrice: 100 };
  storage.set("restaurant-os:cart:table", JSON.stringify({ state: { items: [{ ...bread, quantity: 1, note: "Warm" }] }, version: 0 }));
  const cart = createCartStore("table");
  await cart.persist.rehydrate();
  cart.getState().addItem(bread);
  expect(cart.getState().items).toEqual([{ ...bread, quantity: 2, note: "Warm" }]);
});
