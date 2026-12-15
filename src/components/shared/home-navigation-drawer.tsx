"use client";

import { Menu } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export function HomeNavigationDrawer({ account }: { account: ReactNode }) {
  const focusDestination = useRef(false);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" aria-label="Open navigation" className="px-0 lg:hidden">
          <Menu aria-hidden="true" className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent className="guest-theme max-w-xs"
        onEscapeKeyDown={(event) => {
          if (event.target instanceof Element &&
            event.target.closest("[data-theme-toggle]")?.querySelector('[aria-expanded="true"]')) {
            event.preventDefault();
          }
        }}
        onCloseAutoFocus={(event) => {
          if (!focusDestination.current) return;
          focusDestination.current = false;
          const target = document.getElementById("view-menu");
          if (target) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}>
        <SheetHeader>
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="font-display text-section text-accent-text">Navigation</SheetTitle>
            <ThemeToggle />
          </div>
          <SheetDescription className="sr-only">Explore ordering and account links.</SheetDescription>
        </SheetHeader>
        <nav aria-label="Main navigation" className="grid gap-2 p-5">
          {["Menu", "How it works"].map((label) => (
            <SheetClose asChild key={label}>
              <Button asChild variant="quiet" className="justify-start" onClick={() => { focusDestination.current = true; }}>
                <a href="#view-menu">{label}</a>
              </Button>
            </SheetClose>
          ))}
        </nav>
        <div className="border-t border-border p-5 [&>div]:flex-wrap">{account}</div>
      </SheetContent>
    </Sheet>
  );
}
