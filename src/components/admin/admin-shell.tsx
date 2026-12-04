"use client";

import { Menu, PanelLeft, Utensils } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AdminNavigation } from "@/components/admin/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { SkipLink } from "@/components/shared/skip-link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAdminPolling } from "@/hooks/useAdminPolling";
import { cn } from "@/lib/utils";

const AdminShellContext = createContext({ nameSlot: null as HTMLDivElement | null, lowStock: 0, stockUnavailable: false });

export function AdminPageHeader({ title, restaurantName, description }: {
  title: string;
  restaurantName: string;
  description?: string;
}) {
  const { nameSlot } = useContext(AdminShellContext);
  return (
    <>
      {nameSlot && createPortal(<span className="block truncate" title={restaurantName}>{restaurantName}</span>, nameSlot)}
      <PageHeader title={title} description={description ?? (nameSlot ? undefined : restaurantName)} />
    </>
  );
}

export function DashboardStockLabel() {
  const { lowStock, stockUnavailable } = useContext(AdminShellContext);
  if (stockUnavailable) return "Check current stock";
  return lowStock === 1 ? "1 ingredient at or below threshold" : `${lowStock} ingredients at or below threshold`;
}

export function AdminShell({ userName, logout, children }: { userName: string; logout: ReactNode; children: ReactNode }) {
  const [railExpanded, setRailExpanded] = useState<boolean | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nameSlot, setNameSlot] = useState<HTMLDivElement | null>(null);
  const { data: stock, failed } = useAdminPolling("/api/admin/inventory/low-stock", { count: 0 }, { immediate: true });

  useEffect(() => {
    const tablet = window.matchMedia("(min-width: 48rem)");
    function closeDrawer(event: MediaQueryListEvent) {
      if (event.matches) setDrawerOpen(false);
    }
    tablet.addEventListener("change", closeDrawer);
    return () => tablet.removeEventListener("change", closeDrawer);
  }, []);

  return (
    <AdminShellContext.Provider value={{ nameSlot, lowStock: stock.count, stockUnavailable: failed }}>
      <div className={cn("grid min-h-dvh font-sans print:block print:min-h-0 print:bg-white",
        railExpanded === null ? "md:grid-cols-[4.25rem_minmax(0,1fr)] xl:grid-cols-[13.5rem_minmax(0,1fr)]"
          : railExpanded ? "md:grid-cols-[13.5rem_minmax(0,1fr)]" : "md:grid-cols-[4.25rem_minmax(0,1fr)]",
      )}>
        <SkipLink />
        <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-border bg-card px-2 py-4 md:block print:hidden">
          <Link href="/admin/dashboard" title="Restaurant-OS" className="mb-4 flex min-h-10 items-center gap-2 rounded-control px-3 font-semibold text-primary">
            <Utensils aria-hidden="true" className="size-5 shrink-0" />
            <span className={cn("truncate", railExpanded === null ? "sr-only xl:not-sr-only" : !railExpanded && "sr-only")}>Restaurant-OS</span>
          </Link>
          <AdminNavigation expanded={railExpanded} lowStock={stock.count} />
        </aside>
        <div className="min-w-0">
          <header className="flex min-h-15 items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 sm:px-5 lg:px-7 print:hidden">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger asChild>
                  <Button type="button" variant="quiet" className="size-10 min-w-10 px-0 md:hidden" aria-label="Open admin navigation">
                    <Menu aria-hidden="true" className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[min(85vw,18rem)]">
                  <SheetHeader>
                    <SheetTitle>Restaurant-OS</SheetTitle>
                    <SheetDescription className="sr-only">Choose an admin section.</SheetDescription>
                  </SheetHeader>
                  <div className="p-3"><AdminNavigation expanded lowStock={stock.count} onNavigate={() => setDrawerOpen(false)} /></div>
                </SheetContent>
              </Sheet>
              <Button type="button" variant="quiet" className="hidden size-9 min-w-9 px-0 md:inline-flex" aria-label="Toggle sidebar"
                aria-pressed={railExpanded ?? undefined}
                onClick={() => setRailExpanded((value) => !(value ?? window.matchMedia("(min-width: 80rem)").matches))}>
                <PanelLeft aria-hidden="true" className="size-4" />
              </Button>
              <div ref={setNameSlot} className="min-w-0 font-semibold text-primary empty:after:content-['Restaurant-OS']" />
            </div>
            <div className="flex min-w-0 max-w-[55%] items-center gap-2 sm:gap-4">
              <span className="min-w-0 truncate text-sm text-muted-foreground" title={userName}>{userName}</span>
              <div className="shrink-0 [&_button]:h-9 [&_button]:px-3">{logout}</div>
            </div>
          </header>
          <main id="main-content" tabIndex={-1} className="mx-auto max-w-[100rem] space-y-5 px-4 py-5 sm:px-5 lg:px-7 lg:py-6 print:max-w-none print:p-0">
            {children}
          </main>
        </div>
      </div>
    </AdminShellContext.Provider>
  );
}
