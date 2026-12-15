"use client";

import * as m from "motion/react-m";
import { Plus, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import { DishImage } from "@/components/customer/dish-image";
import { QuantityStepper } from "@/components/customer/quantity-stepper";
import { VegMarker } from "@/components/customer/veg-marker";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { features } from "@/config/features";
import { hasMenuChoices, type CustomerMenuItem } from "@/lib/menu-choices";
import { gentleSpring } from "@/lib/motion";
import { cartLineKey, type CartStore } from "@/store/cart";

export function DishCard({ item, cart, quantity, cartFull, eager, onCustomize }: {
  item: CustomerMenuItem & { rating?: { average: number; count: number } };
  cart: CartStore;
  quantity: number;
  cartFull: boolean;
  eager: boolean;
  onCustomize: () => void;
}) {
  const safe = useMotionSafe();
  const { addItem, updateQuantity } = cart.getState();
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
    <article className="grid grid-cols-[auto_minmax(0,1fr)] content-start items-start gap-x-3 gap-y-1 rounded-surface border border-border bg-card p-3 sm:gap-x-4">
      <DishImage key={item.imageUrl} src={item.imageUrl} eager={eager} />
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap gap-1.5">
          <VegMarker isVeg={item.isVeg} />
          {features.dishRatings && item.rating && item.rating.count > 0 && (
            <span className="inline-flex items-center gap-1 rounded-detail bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
              <Star aria-hidden="true" className="size-3 text-accent-text" />
              {item.rating.average.toFixed(1)} ({item.rating.count} reviews)
            </span>
          )}
          {item.badge && <span className="rounded-detail bg-warning-subtle px-1.5 py-0.5 text-xs font-medium text-accent-text">{item.badge}</span>}
        </div>
        <h3 className="wrap-break-word text-base leading-tight font-semibold text-accent-text">
          {hasChoices && item.isAvailable ? (
            <button type="button" onClick={onCustomize}
              className="relative min-w-11 rounded-detail text-left hover:underline after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
              {item.name}
            </button>
          ) : item.name}
        </h3>
        <p className="line-clamp-2 wrap-break-word text-xs leading-snug text-muted-foreground sm:text-sm">{item.description}</p>
      </div>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-semibold">{item.variants.length > 0 && "From "}<Price amount={item.fromPrice} /></span>
          {!item.isAvailable && <span className="text-sm font-medium text-muted-foreground">Unavailable</span>}
        </div>
        <div className="relative isolate shrink-0">
          <m.span aria-hidden="true" layout={safe} transition={gentleSpring}
            className="pointer-events-none absolute -inset-px -z-10 rounded-control border border-control-border" />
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
            disabled={!item.isAvailable || (!hasChoices && cartFull)}
            aria-label={`Add ${item.name}`}
            className="min-w-16 px-2.5 text-xs uppercase"
            onClick={(event) => {
              if (hasChoices) {
                onCustomize();
                return;
              }
              if (event.detail === 0) nextFocus.current = "increase";
              addItem({ menuItemId: item.id, name: item.name, unitPrice: item.price });
              if (safe) {
                const button = event.currentTarget;
                const image = button.closest("article")?.querySelector("img");
                const from = (image ?? button).getBoundingClientRect();
                void import("@/components/customer/fly-to-cart").then(({ flyToCart }) => flyToCart(from, image?.currentSrc));
              }
            }}
          >
            <Plus aria-hidden="true" className="size-3.5" />Add
          </Button>
          )}
        </div>
      </div>
    </article>
  );
}
