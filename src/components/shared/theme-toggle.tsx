"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { themeChoices, type ThemeChoice } from "@/config/theme";

const options = {
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
  system: { label: "System", icon: Monitor },
};

export function subscribeToTheme(change: () => void) {
  window.addEventListener("restaurant-theme-change", change);
  return () => window.removeEventListener("restaurant-theme-change", change);
}

const serverSnapshot = () => undefined;
const themeSnapshot = () => document.documentElement.dataset.theme as ThemeChoice | undefined;

export function isThemeMenuOpen(target: EventTarget | null) {
  return target instanceof Element &&
    Boolean(target.closest("[data-theme-toggle]")?.querySelector('[aria-expanded="true"]'));
}

export function ThemeToggle({ menuPosition = "below" }: { menuPosition?: "above" | "below" }) {
  const theme = useSyncExternalStore(subscribeToTheme, themeSnapshot, serverSnapshot);
  const [open, setOpen] = useState(false);
  const id = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = useRef<HTMLInputElement>(null);
  const Icon = theme ? options[theme].icon : null;

  useEffect(() => {
    if (!open) return;
    selected.current?.focus();
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return (
    <div ref={container} data-theme-toggle className="relative shrink-0"
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          trigger.current?.focus();
          setOpen(false);
        }
        if (event.key === "Tab") {
          requestAnimationFrame(() => {
            if (!container.current?.contains(document.activeElement)) setOpen(false);
          });
        }
      }}>
      <Button ref={trigger} type="button" variant="outline" className="size-11 px-0 text-accent-text"
        aria-label="Theme" aria-expanded={open} aria-controls={open ? id : undefined}
        disabled={!theme} onClick={() => setOpen((value) => !value)}>
        {Icon && <Icon aria-hidden="true" className="size-5" />}
      </Button>
      {open && (
        <div id={id} role="radiogroup" aria-label="Theme"
          className={`absolute right-0 z-30 grid w-36 gap-1 rounded-surface border border-control-border bg-surface p-1 text-foreground shadow-overlay ${menuPosition === "above" ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {themeChoices.map((choice) => {
            const { label, icon: ChoiceIcon } = options[choice];
            return (
              <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-2 text-sm hover:bg-muted has-[:checked]:bg-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring">
                <input ref={choice === theme ? selected : undefined} className="sr-only" type="radio"
                  name={id} checked={choice === theme} onChange={() => {
                    window.dispatchEvent(new CustomEvent("restaurant-theme-select", { detail: choice }));
                  }} />
                <ChoiceIcon aria-hidden="true" className="size-4 shrink-0" />
                {label}
                {choice === theme && <Check aria-hidden="true" className="ml-auto size-4 text-accent-text" />}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
