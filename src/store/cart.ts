import { createStore } from "zustand/vanilla";
import { createJSONStorage, persist } from "zustand/middleware";
import { MAX_ITEM_QUANTITY, MAX_ORDER_ITEMS, MAX_ORDER_NOTE_LENGTH } from "@/validations/order";

export type CartItem = {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  note: string;
};

type CartProduct = Omit<CartItem, "quantity" | "note">;
type CartState = {
  items: CartItem[];
  addItem: (item: CartProduct) => void;
  removeItem: (menuItemId: string) => void;
  updateQuantity: (menuItemId: string, quantity: number) => void;
  setNote: (menuItemId: string, note: string) => void;
  clear: () => void;
};

export function getCartKey(restaurantId: string, tableId: string) {
  return JSON.stringify([restaurantId, tableId]);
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
          const existing = items.find((line) => line.menuItemId === item.menuItemId);
          if (existing) {
            get().updateQuantity(item.menuItemId, existing.quantity + 1);
          } else if (items.length < MAX_ORDER_ITEMS) {
            set({ items: [...items, { ...item, quantity: 1, note: "" }] });
          }
        },
        removeItem(menuItemId) {
          set({ items: get().items.filter((item) => item.menuItemId !== menuItemId) });
        },
        updateQuantity(menuItemId, quantity) {
          if (!Number.isInteger(quantity) || quantity > MAX_ITEM_QUANTITY) return;
          if (quantity <= 0) {
            get().removeItem(menuItemId);
            return;
          }
          set({ items: get().items.map((item) =>
            item.menuItemId === menuItemId ? { ...item, quantity } : item
          ) });
        },
        setNote(menuItemId, note) {
          set({ items: get().items.map((item) =>
            item.menuItemId === menuItemId ? { ...item, note: note.slice(0, MAX_ORDER_NOTE_LENGTH) } : item
          ) });
        },
        clear() {
          set({ items: [] });
        },
      }),
      {
        name: `restaurant-os:cart:${key}`,
        storage: createJSONStorage(() => window.localStorage),
        partialize: (state) => ({ items: state.items }),
      },
    ),
  );
}

export type CartStore = ReturnType<typeof createCartStore>;
