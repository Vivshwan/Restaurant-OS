"use client";

import { ArrowRight, ShoppingCart, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BillTotals } from "@/components/customer/bill-totals";
import { GuestTheme } from "@/components/customer/guest-theme";
import { PhoneVerification } from "@/components/customer/phone-verification";
import { QuantityStepper } from "@/components/customer/quantity-stepper";
import { tableLabel } from "@/components/customer/table-chip";
import { VerifiedPhone } from "@/components/customer/verified-phone";
import { EmptyState } from "@/components/shared/empty-state";
import { Loader } from "@/components/shared/loader";
import { Price } from "@/components/shared/price";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CheckoutProfile } from "@/lib/customer-session";
import type { CustomerMenuItem } from "@/lib/menu-choices";
import { getOrderStorageKey, getTableOrderPath } from "@/lib/order-tracking";
import { cartLineKey, getCartTotals, type CartItem, type CartStore } from "@/store/cart";
import { MAX_GUEST_NAME_LENGTH, MAX_ORDER_NOTE_LENGTH } from "@/validations/order";

type CartCheckoutProps = {
  cart: CartStore;
  restaurantId: string;
  tableId: string;
  tableNumber: number;
  taxPercent: number;
  profile: CheckoutProfile;
  items: CartItem[];
  availableLines: ReadonlySet<string>;
  editableItems: ReadonlyMap<string, CustomerMenuItem>;
  onEdit: (item: CustomerMenuItem, line: CartItem) => void;
};

export function CartCheckout({
  cart, restaurantId, tableId, tableNumber, taxPercent, profile, items, availableLines, editableItems, onEdit,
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const totals = getCartTotals(items, taxPercent);
  const hasUnavailable = items.some((item) => !availableLines.has(cartLineKey(item)));

  useEffect(() => {
    if (items.length === 0 && dialog.current?.open) browseButton.current?.focus();
  }, [items.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hasUnavailable || placing.current || !items.length) return;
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
      {totals.itemCount > 0 && (
        <GuestTheme className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-3xl border-t border-border px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6">
          <Button type="button" onClick={() => dialog.current?.showModal()}
            className="flex h-auto min-h-14 w-full justify-between gap-2 px-3 py-2 text-left"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ShoppingCart aria-hidden="true" className="size-5 shrink-0" />
              <span>View cart · {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"} · <Price amount={totals.total} />
                <span className="block text-xs font-normal">{tableLabel(tableNumber)}</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-xs">
              Proceed <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          </Button>
        </GuestTheme>
      )}

      <dialog
        ref={dialog}
        aria-labelledby={headingId}
        onCancel={(event) => { if (placing.current) event.preventDefault(); }}
        className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-overlay border border-border bg-card p-0 text-foreground shadow-overlay open:flex backdrop:bg-scrim sm:bottom-4 sm:rounded-overlay"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border px-5 py-2.5">
          <h2 id={headingId} className="font-display text-section text-primary">{verifying ? "Verify your phone" : "Your cart"}</h2>
          <Button type="button" variant="quiet" className="size-11 px-0" aria-label="Close cart"
            disabled={isSubmitting} onClick={() => dialog.current?.close()}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </header>

        {verifying ? (
          <PhoneVerification initialName={guestName} onBack={() => setVerifying(false)}
            onVerified={(maskedPhone, name) => {
              setCheckoutProfile({ name, maskedPhone, signedIn: true, canOrder: true });
              setGuestName(name);
              setVerifying(false);
              void place(name);
            }} />
        ) : items.length > 0 ? (
          <form onSubmit={submit} aria-busy={isSubmitting} className="flex min-h-0 flex-col">
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              <fieldset disabled={isSubmitting} className="min-w-0 space-y-5 px-5 py-4">
                <ul className="divide-y divide-border">
                  {items.map((item) => {
                    const key = cartLineKey(item);
                    const isAvailable = availableLines.has(key);
                    const editable = editableItems.get(item.menuItemId);
                    const choices = [item.variantName, ...(item.options ?? []).map(({ name }) => name)].filter(Boolean).join(" · ");
                    return (
                      <li key={key} className="space-y-3 py-4 first:pt-0">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="break-words font-semibold">{item.name}</h3>
                            {choices && <p className="break-words text-sm font-medium">{choices}</p>}
                            <p className="text-sm text-muted-foreground"><Price amount={item.unitPrice * item.quantity} /></p>
                            {!isAvailable && <p className="text-sm text-destructive">Unavailable</p>}
                          </div>
                          <QuantityStepper name={item.name} quantity={item.quantity} canIncrease={isAvailable}
                            onChange={(quantity) => updateQuantity(key, quantity)}
                          />
                        </div>
                        <Label className="grid gap-1.5">
                          <span>Note for {item.name}</span>
                          <Input placeholder="e.g. less spicy" value={item.note} maxLength={MAX_ORDER_NOTE_LENGTH}
                            onChange={(event) => setNote(key, event.target.value)}
                          />
                        </Label>
                        <div className="flex gap-2">
                          {editable && <Button type="button" variant="outline" onClick={() => onEdit(editable, item)}>Edit</Button>}
                          <Button type="button" variant="quiet" onClick={() => removeItem(key)}>Remove</Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="grid gap-3 border-t border-border pt-4">
                  {checkoutProfile.signedIn && <VerifiedPhone maskedPhone={checkoutProfile.maskedPhone} onLogout={() => {
                    setCheckoutProfile({ name: "", maskedPhone: null, signedIn: false, canOrder: false });
                    setGuestName("");
                    setError("");
                  }} />}
                  <Label className="grid gap-1.5">
                    <span>Name (optional)</span>
                    <Input className="min-h-11" autoComplete="name" value={guestName} maxLength={MAX_GUEST_NAME_LENGTH}
                      onChange={(event) => setGuestName(event.target.value)}
                    />
                  </Label>
                </div>
              </fieldset>
            </div>
            <footer className="shrink-0 space-y-3 border-t border-border bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <BillTotals subtotal={totals.subtotal} tax={totals.tax} total={totals.total} />
              {hasUnavailable && <p className="text-sm text-destructive">Update or remove unavailable items or choices to place your order.</p>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="min-h-11 w-full" disabled={isSubmitting || hasUnavailable}>
                {isSubmitting ? <Loader label="Placing order" /> : "Place order"}
              </Button>
            </footer>
          </form>
        ) : (
          <div className="overflow-y-auto p-5">
            <EmptyState title="Your cart is empty" description="Browse the menu and add a dish to get started.">
              <Button ref={browseButton} type="button" variant="secondary" onClick={() => {
                dialog.current?.close();
                document.getElementById("menu-dishes")?.focus();
              }}>Browse menu</Button>
            </EmptyState>
          </div>
        )}
      </dialog>
    </>
  );
}
