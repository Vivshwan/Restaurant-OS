"use client";

import * as m from "motion/react-m";
import { Check, Drumstick, Leaf, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { QuantityStepper } from "@/components/customer/quantity-stepper";
import { AnimatedNumber } from "@/components/shared/animated-number";
import { useMotionSafe } from "@/components/shared/use-motion-safe";
import { Price } from "@/components/shared/price";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { evaluateMenuChoices, type CustomerMenuItem } from "@/lib/menu-choices";
import { gentleSpring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CartItem } from "@/store/cart";
import { MAX_ORDER_NOTE_LENGTH, modifierLimits } from "@/validations/order";

export function ItemCustomizer({ item, line, onClose, onSave }: {
  item: CustomerMenuItem;
  line?: CartItem;
  onClose: () => void;
  onSave: (value: CartItem) => string | null;
}) {
  const safe = useMotionSafe();
  const drag = useRef<{ pointer: number; start: number; time: number }>(null);
  const snapBack = useRef<Animation>(null);
  const [missingAttempt, setMissingAttempt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [variantId, setVariantId] = useState(() => item.variants.find(({ id }) => id === line?.variantId)?.id);
  const [optionIds, setOptionIds] = useState(() => {
    const attached = new Set(item.modifierGroups.flatMap(({ options }) => options.map(({ id }) => id)));
    return (line?.options ?? []).map(({ id }) => id).filter((id) => attached.has(id));
  });
  const [quantity, setQuantity] = useState(line?.quantity ?? 1);
  const [note, setNote] = useState(line?.note ?? "");
  const [saveError, setSaveError] = useState<string | null>(null);
  const { issues, variant, options, paise } = evaluateMenuChoices(item, variantId, optionIds);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      snapBack.current?.cancel();
      element?.close();
    };
  }, []);

  function startDrag(event: PointerEvent<HTMLHeadingElement>) {
    if (!safe || event.button !== 0 || !event.isPrimary) return;
    snapBack.current?.cancel();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, start: event.clientY, time: event.timeStamp };
  }

  function moveDrag(event: PointerEvent<HTMLHeadingElement>) {
    if (drag.current?.pointer !== event.pointerId || !dialog.current) return;
    const offset = Math.max(0, event.clientY - drag.current.start);
    dialog.current.style.translate = "0 " + offset + "px";
  }

  function finishDrag(event: PointerEvent<HTMLHeadingElement>) {
    const gesture = drag.current;
    const element = dialog.current;
    if (gesture?.pointer !== event.pointerId || !element) return;
    drag.current = null;
    const offset = Math.max(0, event.clientY - gesture.start);
    const fastSwipe = offset > 24 && offset / Math.max(1, event.timeStamp - gesture.time) > 0.65;
    if (safe && event.type === "pointerup" && (offset > 90 || fastSwipe)) {
      onClose();
      return;
    }
    const from = element.style.translate;
    element.style.removeProperty("translate");
    if (safe && from) snapBack.current = element.animate([{ translate: from }, { translate: "0 0px" }], {
      duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (issues.length) {
      setMissingAttempt((value) => value + 1);
      return;
    }
    const error = onSave({
      menuItemId: item.id, name: item.name, quantity, note, unitPrice: paise / 100,
      variantId: variant?.id, variantName: variant?.name, options,
    });
    if (error) setSaveError(error);
    else onClose();
  }

  return (
    <m.dialog ref={dialog} aria-labelledby={headingId} onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="motion-customizer motion-stage fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-lg overflow-hidden rounded-t-overlay border border-control-border bg-card p-0 text-foreground shadow-overlay backdrop:bg-scrim sm:inset-y-0 sm:my-auto sm:h-fit sm:w-[calc(100%-2rem)] sm:rounded-overlay"
      initial={safe ? { y: 36, opacity: 0.86 } : false} animate={safe ? { y: 0, opacity: 1 } : undefined} transition={gentleSpring}>
      <form onSubmit={save} className="flex max-h-[90dvh] flex-col">
        <header className="relative z-10 flex shrink-0 items-center gap-2 border-b border-border-subtle px-5 py-2.5">
          <h2 id={headingId} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag}
            className={cn("min-h-11 min-w-0 flex-1 content-center wrap-break-word font-display text-section text-accent-text",
              safe && "cursor-grab touch-none select-none active:cursor-grabbing")}>{item.name}</h2>
          <ThemeToggle />
          <Button type="button" variant="quiet" className="size-11 shrink-0 px-0" onClick={onClose} aria-label="Close customization">
            <X aria-hidden="true" className="size-4" />
          </Button>
        </header>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          {item.variants.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="font-semibold">Size <span className="ml-1 text-sm font-normal text-muted-foreground">Required</span></legend>
              <p className="text-sm text-muted-foreground">Choose one</p>
              <div className="flex flex-wrap gap-2">
                {item.variants.map((size) => (
                  <Button key={size.id} type="button" variant={variantId === size.id ? "default" : "outline"}
                    aria-pressed={variantId === size.id} disabled={!size.isAvailable} className="motion-option guest-choice min-h-12 min-w-12 rounded-full"
                    onClick={() => { setVariantId(size.id); setSaveError(null); }}>
                    {variantId === size.id && <Check aria-hidden="true" className="motion-pop size-3.5" />}
                    {size.name} <Price amount={size.price} />{!size.isAvailable && " · Unavailable"}
                  </Button>
                ))}
              </div>
            </fieldset>
          )}
          {item.modifierGroups.map((group) => {
            const { minimum, maximum } = modifierLimits(group);
            const groupIds = new Set(group.options.map(({ id }) => id));
            const count = optionIds.filter((id) => groupIds.has(id)).length;
            return (
              <fieldset key={group.id} className="space-y-2 border-t border-border pt-2">
                <legend className="font-semibold">{group.name} <span className="ml-1 text-sm font-normal text-muted-foreground">
                  {minimum > 0 ? "Required" : "Optional"}
                </span></legend>
                <p className="text-sm text-muted-foreground">
                  {Number.isFinite(maximum) ? `Choose up to ${maximum}` : "Choose any"}
                  {minimum > 1 && minimum < maximum && ` · At least ${minimum}`}
                </p>
                {!group.options.length && <p className="text-sm text-muted-foreground">No options available.</p>}
                <div className="flex flex-wrap gap-2">
                  {group.options.map((option) => {
                    const selected = optionIds.includes(option.id);
                    const DietaryIcon = option.isVeg ? Leaf : Drumstick;
                    return (
                      <Button type="button" key={option.id} variant={selected ? "default" : "outline"}
                        aria-pressed={selected} disabled={!selected && (!option.isAvailable || maximum === 0 || (group.selectionType === "MULTIPLE" && count >= maximum))}
                        className="motion-option guest-choice h-auto min-h-12 min-w-12 rounded-full whitespace-normal"
                        onClick={() => {
                          setOptionIds((ids) => selected ? ids.filter((id) => id !== option.id) :
                            [...ids.filter((id) => group.selectionType !== "SINGLE" || !groupIds.has(id)), option.id]);
                          setSaveError(null);
                        }}>
                        <span className={cn("inline-flex items-center gap-1 text-xs",
                          !selected && (option.isVeg ? "text-veg" : "text-non-veg"))}>
                          <DietaryIcon aria-hidden="true" className="size-3.5" />{option.isVeg ? "Veg" : "Non-veg"}
                        </span>
                        {selected && <Check aria-hidden="true" className="motion-pop size-3.5" />}
                        {option.name}
                        {option.priceDelta !== 0 && <span>{option.priceDelta > 0 ? "+" : "−"}<Price amount={Math.abs(option.priceDelta)} /></span>}
                        {!option.isAvailable && <span className="text-xs">Unavailable</span>}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
          <Label className="grid gap-2">
            <span>Special instructions (optional)</span>
            <textarea className="w-full rounded-control border border-control-border bg-card px-3 py-2 text-sm"
              rows={2} maxLength={MAX_ORDER_NOTE_LENGTH} value={note} onChange={(event) => { setNote(event.target.value); setSaveError(null); }} />
          </Label>
        </div>
        <footer className="shrink-0 space-y-2 border-t border-border px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-2">
            <QuantityStepper minimum={1} name={item.name} quantity={quantity} onChange={(value) => { setQuantity(value); setSaveError(null); }} />
            <p aria-live="polite" className="text-right font-semibold">Total <AnimatedNumber amount={paise * quantity / 100} /></p>
          </div>
          <div aria-live="polite" aria-atomic="true">
            {issues.length > 0 && <p key={missingAttempt} id={headingId + "-missing"} className={cn("text-sm text-muted-foreground", missingAttempt > 0 && "motion-fade")}>{issues.join(" ")}</p>}
          </div>
          {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
          <Button type="submit" className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-65" aria-disabled={issues.length > 0}
            aria-describedby={issues.length ? headingId + "-missing" : undefined}>
            <span key={missingAttempt} className={missingAttempt > 0 && issues.length ? "motion-shake" : undefined}>{line ? "Save changes" : "Add to cart"}</span>
          </Button>
        </footer>
      </form>
    </m.dialog>
  );
}
