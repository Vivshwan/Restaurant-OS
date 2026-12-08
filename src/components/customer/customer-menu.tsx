"use client";

import { Check, Drumstick, Leaf, Search } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { CartCheckout } from "@/components/customer/cart-checkout";
import { ItemCustomizer } from "@/components/customer/item-customizer";
import { QuantityStepper } from "@/components/customer/quantity-stepper";
import { EmptyState } from "@/components/shared/empty-state";
import { Price } from "@/components/shared/price";
import { SkipLink } from "@/components/shared/skip-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dishImagePath } from "@/lib/dish-image";
import { evaluateMenuChoices, hasMenuChoices, type CustomerMenuData, type CustomerMenuItem } from "@/lib/menu-choices";
import { menuImageHosts } from "@/lib/menu-image-hosts";
import { cn } from "@/lib/utils";
import { cartLineKey, createCartStore, getCartKey, type CartItem, type CartStore } from "@/store/cart";
import { MAX_ORDER_ITEMS } from "@/validations/order";

function parseRemoteImage(src: string | null) {
  if (!src || !/^https?:\/\//i.test(src)) return null;
  try {
    return new URL(src);
  } catch {
    return null;
  }
}

function MenuImage({ src, name }: { src: string | null; name: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const local = Boolean(src && /^\/(?![\\/])/.test(src));
  const remote = parseRemoteImage(src);
  const optimized = (local && !src?.startsWith(dishImagePath)) ||
    (remote?.protocol === "https:" && remote.port === "" && menuImageHosts.includes(remote.hostname));

  return (
    <div className="relative grid size-22 shrink-0 place-items-center overflow-hidden rounded-control bg-success-subtle sm:size-26">
      {src && (local || remote) && failedSrc !== src ? (
        <Image
          src={src}
          alt=""
          fill
          loading="lazy"
          sizes="(min-width: 640px) 104px, 88px"
          unoptimized={!optimized}
          referrerPolicy="no-referrer"
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span aria-hidden="true" className="absolute inset-2 grid place-items-center rounded-detail border border-primary/25 font-display text-section text-primary">
          {Array.from(name.trim())[0]?.toLocaleUpperCase()}
        </span>
      )}
    </div>
  );
}

function MenuCard({ item, cart, quantity, cartFull, onCustomize }: {
  item: CustomerMenuItem;
  cart: CartStore;
  quantity: number;
  cartFull: boolean;
  onCustomize: () => void;
}) {
  const { addItem, updateQuantity } = cart.getState();
  const DietaryIcon = item.isVeg ? Leaf : Drumstick;
  const addButton = useRef<HTMLButtonElement>(null);
  const increaseButton = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<"add" | "increase" | null>(null);
  const hasChoices = hasMenuChoices(item);

  useEffect(() => {
    if (nextFocus.current === "increase" && quantity > 0) {
      increaseButton.current?.focus({ preventScroll: true });
      nextFocus.current = null;
    } else if (nextFocus.current === "add" && quantity === 0) {
      addButton.current?.focus({ preventScroll: true });
      nextFocus.current = null;
    }
  }, [quantity]);

  return (
    <article className="grid h-full grid-cols-[auto_minmax(0,1fr)] content-start items-start gap-x-3 gap-y-2 py-4 sm:gap-x-4">
      <MenuImage src={item.imageUrl} name={item.name} />
      <div className="min-w-0 space-y-1">
        <h3 className="wrap-break-word text-panel">
          {hasChoices && item.isAvailable ? (
            <button type="button" onClick={onCustomize} className="rounded-detail text-left hover:underline">{item.name}</button>
          ) : item.name}
        </h3>
        {item.badge && <span className="inline-block rounded-control bg-success-subtle px-2 py-0.5 text-xs font-medium text-success">{item.badge}</span>}
        <p className={cn("flex items-center gap-1 text-meta", item.isVeg ? "text-success" : "text-muted-foreground")}>
          <DietaryIcon aria-hidden="true" className="size-3.5 shrink-0" />
          {item.isVeg ? "Veg" : "Non-veg"}
        </p>
        <p className="line-clamp-2 wrap-break-word text-sm text-muted-foreground">{item.description}</p>
      </div>
      <div className="col-span-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-semibold">{item.variants.length > 0 && "From "}<Price amount={item.fromPrice} /></span>
          {!item.isAvailable && <span className="text-sm font-medium text-muted-foreground">Unavailable</span>}
        </div>
        {!hasChoices && quantity > 0 ? (
          <QuantityStepper name={item.name} quantity={quantity} canIncrease={item.isAvailable} increaseRef={increaseButton}
            onChange={(value, byKeyboard) => {
              if (value === 0 && byKeyboard) nextFocus.current = "add";
              updateQuantity(cartLineKey({ menuItemId: item.id }), value);
            }}
          />
        ) : (
          <Button
            type="button"
            ref={addButton}
            variant="outline"
            disabled={!item.isAvailable || (!hasChoices && cartFull)}
            aria-label={`${hasChoices ? "Customize" : "Add"} ${item.name}`}
            className="min-w-20 border-primary text-primary"
            onClick={(event) => {
              if (hasChoices) {
                onCustomize();
                return;
              }
              if (event.detail === 0) nextFocus.current = "increase";
              addItem({ menuItemId: item.id, name: item.name, unitPrice: item.price });
            }}
          >
            {hasChoices ? "Customize" : "Add"}
          </Button>
        )}
      </div>
    </article>
  );
}

export function CustomerMenu({ categories, restaurantId, tableId, taxPercent, initialGuest }: {
  categories: CustomerMenuData;
  restaurantId: string;
  tableId: string;
  taxPercent: number;
  initialGuest: { name: string; phone: string };
}) {
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>();
  const [customizing, setCustomizing] = useState<{ item: CustomerMenuItem; line?: CartItem }>();
  const menuControls = useRef<HTMLDivElement>(null);
  const categoryList = useRef<HTMLUListElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [cart] = useState(() => createCartStore(getCartKey(restaurantId, tableId)));
  const cartItems = useStore(cart, (state) => state.items);
  useEffect(() => { void cart.persist?.rehydrate(); }, [cart]);
  const cartQuantities = new Map(cartItems.map((item) => [cartLineKey(item), item.quantity]));
  const menuItems = categories.flatMap((category) => category.items);
  const menuById = new Map(menuItems.map((item) => [item.id, item]));
  const availableLines = new Set<string>();
  const checkoutItems = cartItems.map((line) => {
    const item = menuById.get(line.menuItemId);
    if (!item) return line;
    const { issues, variant, options, paise } = evaluateMenuChoices(item, line.variantId, (line.options ?? []).map(({ id }) => id));
    if (issues.length) return { ...line, name: item.name };
    availableLines.add(cartLineKey(line));
    return { ...line, name: item.name, unitPrice: paise / 100, variantName: variant?.name, options };
  });
  const query = search.trim().toLowerCase();
  const visibleCategories = useMemo(() => categories.map((category) => ({
    ...category,
    items: category.items.filter((item) =>
      (!vegOnly || item.isVeg) && item.name.toLowerCase().includes(query)
    ),
  })).filter((category) => category.items.length > 0), [categories, query, vegOnly]);

  const hasMenuItems = menuItems.length > 0;
  const selectedCategory = visibleCategories.find(({ id }) => id === activeCategory)?.id ?? visibleCategories[0]?.id;

  useEffect(() => {
    if (visibleCategories.length === 0) return;
    let frame = 0;

    function updateCategory() {
      frame = 0;
      const line = (menuControls.current?.getBoundingClientRect().bottom ?? 0) + 24;
      let visible = visibleCategories[0]?.id;
      for (const { id } of visibleCategories) {
        const section = document.getElementById(`category-${id}`);
        if (section && section.getBoundingClientRect().top <= line) visible = id;
      }
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        visible = visibleCategories.at(-1)?.id ?? visible;
      }
      setActiveCategory(visible);
    }

    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateCategory);
    }

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.cancelAnimationFrame(frame);
    };
  }, [visibleCategories]);

  useEffect(() => {
    const list = categoryList.current;
    const current = list?.querySelector('[aria-current="location"]');
    if (!list || !current) return;
    const viewport = list.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    if (item.right > viewport.right) list.scrollLeft += item.right - viewport.right + 12;
    else if (item.left < viewport.left) list.scrollLeft -= viewport.left - item.left + 12;
  }, [selectedCategory]);

  return (
    <>
      <div className="mx-auto max-w-5xl px-5 pt-5 pb-2 sm:px-8">
        <h2 id="menu" tabIndex={-1} className="w-fit rounded-detail font-display text-section text-primary">Menu</h2>
      </div>
      {hasMenuItems && (
        <div ref={menuControls} className="sticky top-0 z-10 border-b border-border bg-background">
          <div className="mx-auto flex max-w-5xl gap-2 px-5 pt-2 pb-2 sm:px-8">
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
              <Input
                ref={searchInput}
                aria-label="Search menu"
                type="search"
                placeholder="Search menu"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="bg-card pl-9"
              />
            </div>
            <Button
              type="button"
              variant={vegOnly ? "default" : "outline"}
              aria-pressed={vegOnly}
              onClick={() => setVegOnly((value) => !value)}
              className="shrink-0 px-3"
            >
              {vegOnly ? <Check aria-hidden="true" className="size-4" /> : <Leaf aria-hidden="true" className="size-4" />}
              Veg only
            </Button>
          </div>
          {visibleCategories.length > 0 && (
            <nav aria-label="Menu categories" className="mx-auto max-w-5xl">
              <SkipLink target="menu-dishes" label="Skip to dishes" />
              <ul ref={categoryList} className="flex gap-1 overflow-x-auto overscroll-x-contain px-5 pb-1 sm:px-8">
                {visibleCategories.map((category) => (
                  <li key={category.id} className="shrink-0">
                    <a
                      href={`#category-${encodeURIComponent(category.id)}`}
                      aria-current={selectedCategory === category.id ? "location" : undefined}
                      className="inline-flex min-h-11 min-w-11 items-center rounded-t-control border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground hover:bg-muted focus-visible:-outline-offset-2 aria-[current=location]:border-primary aria-[current=location]:bg-success-subtle aria-[current=location]:font-semibold aria-[current=location]:text-primary"
                    >
                      {category.name}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      )}

      <div id="menu-dishes" tabIndex={-1} className={cn("mx-auto max-w-5xl scroll-mt-32 space-y-8 px-5 pt-5 sm:px-8 [&_button]:scroll-mt-36 [&_button]:scroll-mb-24", cartItems.length > 0 && "pb-24")}>
        {visibleCategories.length ? (
          visibleCategories.map((category) => (
            <section
              key={category.id}
              id={`category-${category.id}`}
              tabIndex={-1}
              aria-labelledby={`heading-${category.id}`}
              className="scroll-mt-32 rounded-detail"
            >
              <h2 id={`heading-${category.id}`} className="border-b border-border pb-2 font-display text-section text-primary">
                {category.name}
              </h2>
              <ul className="grid sm:grid-cols-2 sm:gap-x-8 lg:gap-x-10">
                {category.items.map((item) => (
                  <li key={item.id} className="border-b border-border">
                    <MenuCard item={item} cart={cart} quantity={cartQuantities.get(cartLineKey({ menuItemId: item.id })) ?? 0}
                      cartFull={cartItems.length >= MAX_ORDER_ITEMS}
                      onCustomize={() => setCustomizing({ item })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <EmptyState title={hasMenuItems ? "No matching dishes" : "The menu is empty"}
            description={hasMenuItems ? "Try a different search or clear the filters to see the full menu." : "Ask your server what’s available today."}>
            {hasMenuItems && (
              <Button type="button" variant="secondary" onClick={() => {
                setSearch("");
                setVegOnly(false);
                searchInput.current?.focus();
              }}>
                Clear filters
              </Button>
            )}
          </EmptyState>
        )}
      </div>
      <CartCheckout cart={cart} restaurantId={restaurantId} tableId={tableId}
        taxPercent={taxPercent} initialGuest={initialGuest} items={checkoutItems} availableLines={availableLines}
        editableItems={menuById} onEdit={(item, line) => setCustomizing({ item, line })}
      />
      {customizing && <ItemCustomizer item={customizing.item} line={customizing.line}
        onClose={() => setCustomizing(undefined)}
        onSave={(line) => cart.getState().saveLine(line, customizing.line ? cartLineKey(customizing.line) : undefined)}
      />}
    </>
  );
}
