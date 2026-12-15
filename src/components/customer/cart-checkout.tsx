"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import type { ComponentProps, ReactNode } from "react";
import { duration, easeOut } from "@/lib/motion";

import { ArrowLeft, ArrowRight, Pencil, ShoppingCart, Tag, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BillTotals } from "@/components/customer/bill-totals";
import { CheckoutSteps } from "@/components/customer/checkout-steps";
import { DishImage } from "@/components/customer/dish-image";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { GuestTheme } from "@/components/customer/guest-theme";
import { PhoneVerification } from "@/components/customer/phone-verification";
import { QuantityStepper } from "@/components/customer/quantity-stepper";
import { TableChip, tableLabel } from "@/components/customer/table-chip";
import { VegMarker } from "@/components/customer/veg-marker";
import { VerifiedPhone } from "@/components/customer/verified-phone";
import { EmptyState } from "@/components/shared/empty-state";
import { Loader } from "@/components/shared/loader";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { PresenceItem, PresenceList } from "@/components/shared/motion";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { features } from "@/config/features";
import type { CheckoutProfile } from "@/lib/customer-session";
import type { CustomerMenuItem } from "@/lib/menu-choices";
import { getOrderStorageKey, getTableOrderPath } from "@/lib/order-tracking";
import { cartLineKey, getCartTotals, type CartItem, type CartStore } from "@/store/cart";
import { MAX_GUEST_NAME_LENGTH, MAX_ORDER_NOTE_LENGTH } from "@/validations/order";

type CartCheckoutProps = {
  cart: CartStore;
  restaurantId: string;
  restaurantName: string;
  tableId: string;
  tableNumber: number;
  taxPercent: number;
  profile: CheckoutProfile;
  items: CartItem[];
  availableLines: ReadonlySet<string>;
  editableItems: ReadonlyMap<string, CustomerMenuItem>;
  onEdit: (item: CustomerMenuItem, line: CartItem) => void;
  appliedOffer?: { label: string; discount: number; subtotal: number; tax: number; total: number };
};

export function CartCheckout({
  cart, restaurantId, restaurantName, tableId, tableNumber, taxPercent, profile, items, availableLines, editableItems, onEdit, appliedOffer,
}: CartCheckoutProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const browseButton = useRef<HTMLButtonElement>(null);
  const placing = useRef(false);
  const headingId = useId();
  const router = useRouter();
  const { updateQuantity, removeItem, setNote, clear } = cart.getState();
  const [guestName, setGuestName] = useState(profile.name);
  const [checkoutProfile, setCheckoutProfile] = useState(profile);
  const [verifying, setVerifying] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const totals = getCartTotals(items, taxPercent);
  const offer = features.offers && appliedOffer && appliedOffer.discount > 0 ? appliedOffer : undefined;
  const preview = offer ?? totals;
  const hasUnavailable = items.some((item) => !availableLines.has(cartLineKey(item)));

  useEffect(() => {
    if (items.length === 0 && dialog.current?.open) browseButton.current?.focus();
  }, [items.length]);

  useEffect(() => {
    if (reviewing && !verifying && dialog.current?.open) reviewHeading.current?.focus();
  }, [reviewing, verifying]);

  function browseMenu() {
    dialog.current?.close();
    document.getElementById("menu-dishes")?.focus();
  }

  function back() {
    if (verifying) setVerifying(false);
    else if (reviewing) setReviewing(false);
    else browseMenu();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewing || hasUnavailable || placing.current || !items.length) return;
    if (!checkoutProfile.canOrder) {
      setVerifying(true);
      return;
    }
    await place(guestName);
  }

  async function place(name: string) {
    if (placing.current || items.length === 0 || hasUnavailable) return;
    placing.current = true;
    setIsSubmitting(true);
    setError("");

    let orderId: string;
    const fallback = "Couldn’t place your order. Check your connection and try again.";
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId, tableId, guestName: name,
          items: items.map(({ menuItemId, variantId, options, quantity, note }) => ({
            menuItemId, variantId, optionIds: (options ?? []).map(({ id }) => id), quantity, note,
          })),
        }),
      }).catch(() => { throw new Error(fallback); });
      const body = await response.json() as { success: boolean; data?: { orderId: string }; error?: string };
      if (response.status === 401 || response.status === 403) {
        setCheckoutProfile({ name: "", maskedPhone: null, signedIn: false, canOrder: false });
      }
      if (!response.ok || !body.success || !body.data?.orderId) {
        throw new Error(body.error || fallback);
      }
      orderId = body.data.orderId;
    } catch (cause) {
      setError(cause instanceof Error && !(cause instanceof SyntaxError)
        ? cause.message : fallback);
      placing.current = false;
      setIsSubmitting(false);
      return;
    }

    try {
      clear();
      localStorage.setItem(getOrderStorageKey(restaurantId, tableId), orderId);
    } catch {
      // Browser storage may be unavailable even though the order was accepted.
    }

    dialog.current?.close();
    router.replace(getTableOrderPath(restaurantId, tableId, orderId));
  }

  return (
    <>
      <AnimatePresence initial={false}>
        {totals.itemCount > 0 && (
          <CartBar key="cart-bar">
            <Button type="button" onClick={() => dialog.current?.showModal()}
              className="flex h-auto min-h-14 w-full justify-between gap-2 px-3 py-2 text-left"
            >
              <span className="flex min-w-0 items-center gap-2">
                <ShoppingCart data-cart-target aria-hidden="true" className="size-5 shrink-0" />
                <span>View cart · <span key={totals.itemCount} className="motion-bump inline-block tabular-nums">{totals.itemCount}</span> {totals.itemCount === 1 ? "item" : "items"} · <AnimatedNumber amount={totals.total} />
                  <span className="block text-xs font-normal">{tableLabel(tableNumber)}</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-xs">
                Proceed <ArrowRight aria-hidden="true" className="size-4" />
              </span>
            </Button>
          </CartBar>
        )}
      </AnimatePresence>

      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onCancel={(event) => { if (placing.current) event.preventDefault(); }}
        onClose={() => { setReviewing(false); setVerifying(false); setError(""); }}
        className="motion-stage fixed inset-0 m-auto h-dvh max-h-dvh w-full max-w-120 overflow-hidden border-0 bg-transparent p-0 backdrop:bg-overlay sm:h-[min(100dvh,54rem)] sm:rounded-overlay"
      >
        <GuestTheme className="flex h-full flex-col border-border sm:border sm:rounded-overlay">
          <header className="relative z-10 flex shrink-0 items-center justify-between gap-1 border-b border-border bg-card px-2 py-1.5">
            <Button type="button" variant="quiet" className="size-11 shrink-0 px-0" aria-label="Back"
              disabled={isSubmitting} onClick={back}><ArrowLeft aria-hidden="true" className="size-5" /></Button>
            <span className="min-w-0 wrap-break-word text-center font-display text-base font-semibold text-accent-text">{restaurantName}</span>
            <TableChip number={tableNumber} />
            <ThemeToggle />
            <Button type="button" variant="quiet" className="size-11 shrink-0 px-0" aria-label="Close cart"
              disabled={isSubmitting} onClick={() => dialog.current?.close()}><X aria-hidden="true" className="size-5" /></Button>
          </header>
          <CheckoutSteps current={reviewing ? 2 : 1} />
          <h2 id={headingId} className="sr-only">{verifying ? "Verify your phone" : "Your cart"}</h2>

          <AnimatePresence initial={false} mode="popLayout">
            {items.length === 0 ? (
              <div key="empty" className="overflow-y-auto p-4">
                <EmptyState illustrate title="Your cart is empty" description="Browse the menu and add a dish to get started.">
                  <Button ref={browseButton} type="button" variant="secondary" onClick={browseMenu}>Back to menu</Button>
                </EmptyState>
              </div>
            ) : verifying ? (
              <PhoneVerification key="verify" initialName={guestName} onBack={() => setVerifying(false)}
                onVerified={(maskedPhone, name) => {
                  setCheckoutProfile({ name, maskedPhone, signedIn: true, canOrder: true });
                  setGuestName(name);
                  setVerifying(false);
                  void place(name);
                }} />
            ) : (
              <CartForm key="cart-form" onSubmit={submit} aria-busy={isSubmitting} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
                  <fieldset disabled={isSubmitting} className="min-w-0 space-y-3 rounded-surface border border-border bg-card p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 ref={reviewHeading} tabIndex={-1} className="flex items-center gap-2 font-semibold">Your order <ShoppingCart aria-hidden="true" className="size-4 text-accent-text" /></h3>
                      <span className="rounded-full bg-warning-subtle px-2 py-1 text-xs font-semibold text-accent-text">
                        {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"}
                      </span>
                    </div>
                    <ul className="relative grid gap-2.5"><PresenceList>
                      {items.map((item) => {
                        const key = cartLineKey(item);
                        const isAvailable = availableLines.has(key);
                        const editable = editableItems.get(item.menuItemId);
                        const choices = [item.variantName, ...(item.options ?? []).map(({ name }) => name)].filter(Boolean).join(" · ");
                        return (
                          <PresenceItem key={key} enter className="space-y-2 rounded-control border border-border bg-background/40 p-2.5">
                            <div className="flex items-start gap-2.5">
                              <DishImage src={editable?.imageUrl ?? null} thumbnail />
                              <div className="min-w-0 flex-1">
                                <h4 className="wrap-break-word text-sm font-semibold text-accent-text">{reviewing && <span>{item.quantity} × </span>}{item.name}</h4>
                                {editable && <VegMarker isVeg={editable.isVeg} />}
                                {choices && <p className="mt-1 wrap-break-word text-xs text-muted-foreground">{choices}</p>}
                                {!isAvailable && <p className="mt-1 text-xs text-destructive">Unavailable</p>}
                                <p className="mt-1 text-sm font-semibold"><AnimatedNumber amount={item.unitPrice * item.quantity} /></p>
                              </div>
                            </div>
                            {reviewing ? (item.note && <p className="wrap-break-word text-xs text-muted-foreground">Note: {item.note}</p>) : (
                              <>
                                <Label className="grid gap-1.5">
                                  <span className="sr-only">Note for {item.name}</span>
                                  <Input placeholder="Note: e.g. extra basil" value={item.note} maxLength={MAX_ORDER_NOTE_LENGTH}
                                    onChange={(event) => setNote(key, event.target.value)} />
                                </Label>
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <QuantityStepper name={item.name} quantity={item.quantity} canIncrease={isAvailable}
                                    onChange={(quantity) => updateQuantity(key, quantity)} />
                                  <div className="flex flex-wrap">
                                    {editable && <Button type="button" variant="quiet" className="px-2 text-xs" onClick={() => onEdit(editable, item)}>
                                      <Pencil aria-hidden="true" className="size-3.5" /> Customise
                                    </Button>}
                                    <Button type="button" variant="quiet" className="px-2 text-xs" onClick={() => removeItem(key)}>
                                      <Trash2 aria-hidden="true" className="size-3.5" /> Remove
                                    </Button>
                                  </div>
                                </div>
                              </>
                            )}
                          </PresenceItem>
                        );
                      })}
                    </PresenceList></ul>
                    {reviewing && <div className="grid gap-3 border-t border-border pt-3">
                      {checkoutProfile.signedIn && <VerifiedPhone maskedPhone={checkoutProfile.maskedPhone} onLogout={() => {
                        setCheckoutProfile({ name: "", maskedPhone: null, signedIn: false, canOrder: false });
                        setGuestName("");
                        setError("");
                      }} />}
                      <Label className="grid gap-1.5">
                        <span>Name (optional)</span>
                        <Input autoComplete="name" value={guestName} maxLength={MAX_GUEST_NAME_LENGTH}
                          onChange={(event) => setGuestName(event.target.value)} />
                      </Label>
                    </div>}
                  </fieldset>
                  {reviewing && <>
                    {offer && <p className="flex items-center gap-2 rounded-control border border-border bg-warning-subtle p-3 text-sm text-accent-text">
                      <Tag aria-hidden="true" className="size-4 shrink-0" />{offer.label}
                    </p>}
                    <div className="rounded-surface border border-border bg-card p-3">
                      <BillTotals subtotal={preview.subtotal} tax={preview.tax} total={preview.total} taxPercent={taxPercent} discount={offer?.discount} />
                    </div>
                  </>}
                </div>
                <footer className="shrink-0 space-y-2 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  {hasUnavailable && <p className="text-sm text-destructive">Update or remove unavailable items or choices to place your order.</p>}
                  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                  {reviewing ? (
                    <Button key="place" type="submit" className="min-h-12 w-full" disabled={isSubmitting || hasUnavailable}>
                      {isSubmitting ? <Loader label="Placing order" /> : <span>{error ? "Try again" : "Place order"} · <AnimatedNumber amount={preview.total} /></span>}
                    </Button>
                  ) : (
                    <Button key="review" type="button" className="min-h-12 w-full" onClick={() => setReviewing(true)}>
                      Review order <ArrowRight aria-hidden="true" className="size-4" />
                    </Button>
                  )}
                </footer>
              </CartForm>
            )}
          </AnimatePresence>
        </GuestTheme>
      </dialog>
    </>
  );
}

function CartForm(props: ComponentProps<typeof m.form>) {
  const present = useIsPresent();
  return <m.form {...props} inert={!present} />;
}

function CartBar({ children }: { children: ReactNode }) {
  const safe = useMotionSafe();
  const present = useIsPresent();
  return (
    <m.div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-3xl" inert={!present}
      initial={safe ? { y: 16, opacity: 0 } : false}
      animate={safe ? { y: 0, opacity: 1 } : undefined}
      exit={safe ? { y: 16, opacity: 0 } : undefined}
      transition={{ duration: duration.base / 1000, ease: easeOut }}>
      <GuestTheme className="motion-stage border-t border-border px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6">
        {children}
      </GuestTheme>
    </m.div>
  );
}
