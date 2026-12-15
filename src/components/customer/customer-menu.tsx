"use client";

import * as m from "motion/react-m";
import { Check, Leaf, Search, SlidersHorizontal, Tag, Utensils } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { CartCheckout } from "@/components/customer/cart-checkout";
import { DishCard } from "@/components/customer/dish-card";
import { GuestTheme } from "@/components/customer/guest-theme";
import { ItemCustomizer } from "@/components/customer/item-customizer";
import { MotionProvider } from "@/components/shared/motion-provider";
import { PresenceItem, PresenceList } from "@/components/shared/motion";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { EmptyState } from "@/components/shared/empty-state";
import { SkipLink } from "@/components/shared/skip-link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { features } from "@/config/features";
import { evaluateMenuChoices, type CustomerMenuData, type CustomerMenuItem } from "@/lib/menu-choices";
import { filterMotionLimit, gentleSpring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { cartLineKey, createCartStore, getCartKey, type CartItem } from "@/store/cart";
import { MAX_ORDER_ITEMS } from "@/validations/order";

export function CustomerMenu(props: CustomerMenuProps) {
  return <MotionProvider layout><MenuContent {...props} /></MotionProvider>;
}

type CustomerMenuProps = {
  categories: CustomerMenuData;
  restaurantId: string;
  restaurantName: string;
  tableId: string;
  tableNumber: number;
  taxPercent: number;
  profile: import("@/lib/customer-session").CheckoutProfile;
  children: ReactNode;
  activeOffer?: string;
};

function MenuContent({ categories, restaurantId, restaurantName, tableId, tableNumber, taxPercent, profile, children, activeOffer }: CustomerMenuProps) {
  const safe = useMotionSafe();
  const [filterSource, setFilterSource] = useState<CustomerMenuData>();
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [filtersVisible, setFiltersVisible] = useState(true);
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

  const filterChanged = filterSource === categories;
  const animatedDishes = new Set(visibleCategories.flatMap(({ items }) => items).slice(0, filterMotionLimit).map(({ id }) => id));
  const visibleByCategory = new Map(visibleCategories.map(({ id, items }) => [id, items]));
  const hasMenuItems = menuItems.length > 0;
  const eagerDishes = visibleCategories.flatMap(({ items }) => items).slice(0, 2);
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
    const left = item.right > viewport.right ? item.right - viewport.right + 12 : Math.min(0, item.left - viewport.left - 12);
    if (left) list.scrollBy({ left, behavior: safe ? "smooth" : "instant" });
  }, [selectedCategory, safe]);

  return (
    <>
      <GuestTheme className="motion-stage min-h-dvh pb-10">
        {children}
        <h1 id="menu" tabIndex={-1} className="sr-only">Menu</h1>
        {hasMenuItems && (
          <div ref={menuControls} className="sticky top-0 z-10 border-b border-border bg-background">
            <div className="mx-auto flex max-w-3xl gap-2 px-4 py-3 sm:px-6">
              <div className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-muted-foreground" />
                <Input
                  ref={searchInput}
                  aria-label="Search menu"
                  type="search"
                  placeholder="Search dishes…"
                  value={search}
                  onChange={(event) => { setFilterSource(categories); setSearch(event.target.value); }}
                  className="bg-card pl-9"
                />
              </div>
              <Button type="button" variant="outline" aria-label="Menu filters" aria-expanded={filtersVisible} aria-controls="menu-filters"
                onClick={() => setFiltersVisible((value) => !value)} className="size-11 shrink-0 px-0">
                <SlidersHorizontal aria-hidden="true" className="size-4" />
              </Button>
            </div>
            <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pb-2 sm:px-6">
              {visibleCategories.length > 0 && (
                <nav aria-label="Menu categories" className="min-w-0 flex-1">
                  <SkipLink target="menu-dishes" label="Skip to dishes" />
                  <m.ul layoutScroll={safe} ref={categoryList} className="flex gap-1.5 overflow-x-auto overscroll-x-contain">
                    {visibleCategories.map((category) => (
                      <li key={category.id} className="shrink-0">
                        <a
                          href={`#category-${encodeURIComponent(category.id)}`}
                          aria-current={selectedCategory === category.id ? "location" : undefined}
                          className="relative isolate inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold whitespace-nowrap text-muted-foreground hover:bg-muted focus-visible:-outline-offset-2 aria-[current=location]:border-primary aria-[current=location]:text-primary-foreground"
                        >
                          {selectedCategory === category.id && <m.span aria-hidden="true" layoutId={safe ? "menu-category" : undefined} initial={false}
                            transition={gentleSpring} className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-primary" />}
                          {selectedCategory === category.id
                            ? <Check aria-hidden="true" className="size-3.5" />
                            : <Utensils aria-hidden="true" className="size-3.5" />}
                          {category.name}
                        </a>
                      </li>
                    ))}
                  </m.ul>
                </nav>
              )}
              <div id="menu-filters" hidden={!filtersVisible}>
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <Label htmlFor="veg-only" className="flex min-h-11 items-center gap-1 text-xs">
                    <Leaf aria-hidden="true" className="size-3.5 text-success" />Veg only
                  </Label>
                  <Switch id="veg-only" checked={vegOnly} onCheckedChange={(value) => { setFilterSource(categories); setVegOnly(value); }} className="before:border before:border-control-border before:bg-muted [&>span]:bg-muted-foreground data-[state=checked]:[&>span]:bg-primary-foreground" />
                </div>
              </div>
            </div>
          </div>
        )}

        {features.offers && activeOffer && <p className="flex items-center justify-center gap-2 border-b border-border bg-warning-subtle px-4 py-2 text-center text-sm text-accent-text">
          <Tag aria-hidden="true" className="size-4 shrink-0" />{activeOffer}
        </p>}

        <div id="menu-dishes" tabIndex={-1} className={cn("motion-loaded-content mx-auto max-w-3xl scroll-mt-32 space-y-3 px-4 pt-4 sm:px-6 [&_button]:scroll-mt-36 [&_button]:scroll-mb-24", cartItems.length > 0 && "pb-24")}>
          {categories.map((category) => (
              <section
                key={category.id}
                id={`category-${category.id}`}
                tabIndex={-1}
                aria-labelledby={`heading-${category.id}`}
                className="scroll-mt-32 rounded-detail has-[ul:empty]:hidden"
              >
                <h2 id={`heading-${category.id}`} className="sr-only">
                  {category.name}
                </h2>
                <ul className="relative grid gap-3"><PresenceList>
                  {visibleByCategory.get(category.id)?.map((item) => (
                    <PresenceItem key={item.id} enabled={animatedDishes.has(item.id)} enter={filterChanged}>
                      <DishCard item={item} cart={cart} quantity={cartQuantities.get(cartLineKey({ menuItemId: item.id })) ?? 0}
                        cartFull={cartItems.length >= MAX_ORDER_ITEMS} eager={eagerDishes.includes(item)}
                        onCustomize={() => setCustomizing({ item })}
                      />
                    </PresenceItem>
                  ))}
                </PresenceList></ul>
              </section>
            ))}
          {!visibleCategories.length && (
            <EmptyState illustrate title={hasMenuItems ? "No dishes match." : "The menu is empty"}
              description={hasMenuItems ? undefined : "Ask your server what’s available today."}>
              {hasMenuItems && (
                <Button type="button" variant="secondary" onClick={() => {
                  setFilterSource(categories);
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
        {customizing && <ItemCustomizer item={customizing.item} line={customizing.line}
          onClose={() => setCustomizing(undefined)}
          onSave={(line) => cart.getState().saveLine(line, customizing.line ? cartLineKey(customizing.line) : undefined)}
        />}
      </GuestTheme>
      <CartCheckout cart={cart} restaurantId={restaurantId} restaurantName={restaurantName} tableId={tableId} tableNumber={tableNumber}
        taxPercent={taxPercent} profile={profile} items={checkoutItems} availableLines={availableLines}
        editableItems={menuById} onEdit={(item, line) => setCustomizing({ item, line })}
      />
    </>
  );
}
