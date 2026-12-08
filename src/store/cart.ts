import { createStore } from "zustand/vanilla";
import { createJSONStorage, persist } from "zustand/middleware";
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS, MAX_ORDER_NOTE_LENGTH } from "@/validations/order";

export type CartItem = {
  menuItemId: string;
  variantId?: string;
  variantName?: string;
  options?: { id: string; name: string }[];
  name: string;
  unitPrice: number;
  quantity: number;
  note: string;
};

type CartProduct = Omit<CartItem, "quantity" | "note">;
type CartState = {
  items: CartItem[];
  addItem: (item: CartProduct) => void;
  saveLine: (item: CartItem, previousKey?: string) => string | null;
  removeItem: (key: string) => void;
  updateQuantity: (key: string, quantity: number) => void;
  setNote: (key: string, note: string) => void;
  clear: () => void;
};

export function getCartKey(restaurantId: string, tableId: string) {
  return JSON.stringify([restaurantId, tableId]);
}

export function cartLineKey({ menuItemId, variantId, options }: Pick<CartItem, "menuItemId" | "variantId" | "options">) {
  return JSON.stringify([menuItemId, variantId ?? null, (options ?? []).map(({ id }) => id).sort()]);
}

export function getCartTotals(items: CartItem[], taxPercent: number) {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalPaise = items.reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0);
  const taxPaise = Math.round(subtotalPaise * Math.round(taxPercent * 100) / 10000);
  return { itemCount, subtotal: subtotalPaise / 100, tax: taxPaise / 100, total: (subtotalPaise + taxPaise) / 100 };
}

export function createCartStore(key: string) {
  return createStore<CartState>()(
    persist(
      (set, get) => ({
        items: [],
        addItem(item) {
          const { items } = get();
          const key = cartLineKey(item);
          const existing = items.find((line) => cartLineKey(line) === key);
          if (existing) {
            get().updateQuantity(key, existing.quantity + 1);
          } else if (items.length < MAX_ORDER_ITEMS) {
            set({ items: [...items, { ...item, quantity: 1, note: "" }] });
          }
        },
        saveLine(item, previousKey) {
          const key = cartLineKey(item);
          const items = get().items;
          const matching = items.find((line) => cartLineKey(line) === key && key !== previousKey);
          const quantity = item.quantity + (matching?.quantity ?? 0);
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
            return `A cart line can contain up to ${MAX_ITEM_QUANTITY} units.`;
          }
          const note = item.note.trim().slice(0, MAX_ORDER_NOTE_LENGTH);
          if (matching && matching.note.trim() !== note) {
            return "A line with those choices already has different instructions. Edit that line to combine them.";
          }
          const index = items.findIndex((line) => cartLineKey(line) === (matching ? key : previousKey));
          const next = items.filter((line) => ![previousKey, key].includes(cartLineKey(line)));
          if (next.length >= MAX_ORDER_ITEMS) return `Your cart can contain up to ${MAX_ORDER_ITEMS} lines.`;
          next.splice(index < 0 ? next.length : index, 0, { ...item, quantity, note });
          set({ items: next });
          return null;
        },
        removeItem(key) {
          set({ items: get().items.filter((item) => cartLineKey(item) !== key) });
        },
        updateQuantity(key, quantity) {
          if (!Number.isInteger(quantity) || quantity > MAX_ITEM_QUANTITY) return;
          if (quantity <= 0) {
            get().removeItem(key);
            return;
          }
          set({ items: get().items.map((item) =>
            cartLineKey(item) === key ? { ...item, quantity } : item
          ) });
        },
        setNote(key, note) {
          set({ items: get().items.map((item) =>
            cartLineKey(item) === key ? { ...item, note: note.slice(0, MAX_ORDER_NOTE_LENGTH) } : item
          ) });
        },
        clear() {
          set({ items: [] });
        },
      }),
      {
        name: `restaurant-os:cart:${key}`,
        storage: createJSONStorage(() => window.localStorage),
        skipHydration: true,
        partialize: (state) => ({ items: state.items }),
      },
    ),
  );
}

export type CartStore = ReturnType<typeof createCartStore>;
