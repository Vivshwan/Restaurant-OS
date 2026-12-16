"use client";

import { ChevronDown, Menu, PanelLeft, Utensils } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { LayoutGroup } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AdminFeatureSlots, type AdminFeatureContent } from "@/components/admin/admin-feature-slots";
import { AdminChartScope } from "@/components/admin/admin-chart-motion";
import { LiveIndicator } from "@/components/admin/live-indicator";
import { AdminNavigation } from "@/components/admin/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { MotionProvider } from "@/components/shared/motion-provider";
import { PageTransition } from "@/components/shared/page-transition";
import { ThemeToggle, isThemeMenuOpen } from "@/components/shared/theme-toggle";
import { SkipLink } from "@/components/shared/skip-link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAdminPolling } from "@/hooks/useAdminPolling";
import { getAdminSection } from "@/lib/admin-sections";
import { cn } from "@/lib/utils";

const AdminSyncContext = createContext<number | null>(null);
const dashboardRefreshMs = 15000;

export function AdminPageHeader({ title, description, actions, featureSlots }: {
  title: string;
  restaurantName: string;
  description?: string;
  actions?: ReactNode;
  featureSlots?: AdminFeatureContent;
}) {
  return (
    <div className="[&_h1]:font-display [&_h1]:text-[2rem] [&_h1]:leading-tight">
      <PageHeader title={title} description={description} actions={actions || featureSlots ? <>{actions}<AdminFeatureSlots slots={featureSlots} /></> : undefined} />
    </div>
  );
}

export function DashboardRefresh() {
  const lastSyncedAt = useContext(AdminSyncContext);
  const lastRefreshAt = useRef<number | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (lastSyncedAt === null) return;
    lastRefreshAt.current ??= lastSyncedAt;
    if (document.visibilityState === "visible" && lastSyncedAt - lastRefreshAt.current >= dashboardRefreshMs) {
      lastRefreshAt.current = lastSyncedAt;
      router.refresh();
    }
  }, [lastSyncedAt, router]);

  return null;
}

function AdminWordmark({ name, logo, labelClass }: { name: string; logo?: string; labelClass?: string }) {
  return (
    <Link href="/admin/dashboard" aria-label="Restaurant-OS dashboard" className="flex min-h-13 items-center gap-2.5 rounded-control px-2">
      {logo ? <Image src={logo} width={32} height={32} alt="" unoptimized className="size-8 shrink-0 object-contain" /> : (
        <span className="grid size-8 shrink-0 place-items-center rounded-detail border border-control-border bg-warning-subtle text-accent-text">
          <Utensils aria-hidden="true" className="size-4" />
        </span>
      )}
      <span className={cn("min-w-0", labelClass)}>
        <span className="block whitespace-nowrap font-display text-[1.25rem] leading-tight font-semibold text-accent-text">Restaurant-OS</span>
        <span className="block truncate text-xs tracking-wide text-muted-foreground uppercase" title={name}>{name}</span>
      </span>
    </Link>
  );
}

export function AdminShell({ userName, restaurantName, logo, logout, children, featureSlots }: {
  userName: string; restaurantName: string; logo?: string; logout: ReactNode; children: ReactNode;
  featureSlots?: Pick<AdminFeatureContent, "globalSearch" | "notifications">;
}) {
  const [railExpanded, setRailExpanded] = useState<boolean | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pathname = usePathname();
  const [page, setPage] = useState({ pathname, alternate: false });
  if (page.pathname !== pathname) setPage({ pathname, alternate: !page.alternate });
  const [, , segment = "dashboard", child, leaf] = pathname.split("/");
  const pageName = segment === "orders" && child === "history" ? "Order history"
    : segment === "orders" && leaf === "receipt" ? "Receipt"
    : segment === "tables" && child === "print" ? "Print QR codes"
    : getAdminSection(segment) ?? "Admin";
  const labelClass = railExpanded === null ? "sr-only xl:not-sr-only" : !railExpanded ? "sr-only" : undefined;
  const footerClass = railExpanded === null ? "hidden xl:grid" : railExpanded ? "grid" : "hidden";
  const initials = userName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "A";
  const { data: stock } = useAdminPolling("/api/admin/inventory/low-stock", { count: 0 }, { immediate: true });
  const { data: orders, failed, lastSyncedAt } = useAdminPolling<{ id: string }[] | null>("/api/admin/orders/active", null, { immediate: true });

  useEffect(() => {
    const tablet = window.matchMedia("(min-width: 48rem)");
    function closeDrawer(event: MediaQueryListEvent) {
      if (event.matches) setDrawerOpen(false);
    }
    tablet.addEventListener("change", closeDrawer);
    return () => tablet.removeEventListener("change", closeDrawer);
  }, []);

  const profile = (
    <>
      <p className="wrap-break-word px-1 text-sm font-semibold">{userName || "Admin"}</p>
      <div className="[&_button]:min-h-11 [&_button]:w-full [&_button]:justify-start [&_button]:px-2.5">{logout}</div>
    </>
  );

  return (
    <AdminSyncContext.Provider value={lastSyncedAt}>
      <MotionProvider layout>
        <div data-rail-expanded={railExpanded ?? undefined} className={cn("admin-shell grid min-h-dvh bg-background font-sans text-foreground print:block print:min-h-0 print:bg-paper print:text-print-ink",
          railExpanded === null ? "md:grid-cols-[4rem_minmax(0,1fr)] xl:grid-cols-[13.5rem_minmax(0,1fr)]"
            : railExpanded ? "md:grid-cols-[13.5rem_minmax(0,1fr)]" : "md:grid-cols-[4rem_minmax(0,1fr)]",
        )}>
          <SkipLink />
          <aside className="isolate sticky top-0 hidden h-dvh min-w-0 flex-col md:flex print:hidden">
            <div aria-hidden="true" className="admin-rail-backdrop pointer-events-none absolute inset-y-0 left-0 -z-10 w-54 origin-left bg-card" />
            <div aria-hidden="true" className="admin-rail-divider pointer-events-none absolute inset-y-0 left-0 z-0 w-px bg-border-subtle" />
            <div className="border-b border-border px-2 py-2">
              <AdminWordmark name={restaurantName} logo={logo} labelClass={labelClass} />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              <LayoutGroup id="admin-rail">
                <AdminNavigation expanded={railExpanded} lowStock={stock.count} activeOrders={orders?.length} />
              </LayoutGroup>
            </div>
            <div className={cn("gap-2 border-t border-border p-3", footerClass)}>{profile}</div>
            <div className={cn("border-t border-border p-2", railExpanded === null ? "xl:hidden" : railExpanded && "hidden")}>
              <details className="relative">
                <summary aria-label="Sidebar account menu" className="grid min-h-11 min-w-11 cursor-pointer list-none place-items-center rounded-control text-xs font-bold text-accent-text hover:bg-muted [&::-webkit-details-marker]:hidden">
                  <span className="grid size-8 place-items-center rounded-full bg-warning-subtle" aria-hidden="true">{initials}</span>
                </summary>
                <div className="absolute bottom-0 left-full z-20 ml-2 grid w-44 gap-2 rounded-surface border border-border bg-card p-3 shadow-overlay">{profile}</div>
              </details>
            </div>
          </aside>
          <div className="min-w-0">
            <header className="flex min-h-16 items-center justify-between gap-2 border-b border-border-subtle bg-card px-3 py-2 sm:px-5 lg:px-7 print:hidden">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                  <SheetTrigger asChild>
                    <Button type="button" variant="quiet" className="size-11 px-0 md:hidden" aria-label="Open admin navigation">
                      <Menu aria-hidden="true" className="size-5" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[min(85vw,18rem)]"
                    onEscapeKeyDown={(event) => { if (isThemeMenuOpen(event.target)) event.preventDefault(); }}>
                    <SheetHeader>
                      <SheetTitle className="sr-only">Admin navigation</SheetTitle>
                      <SheetDescription className="sr-only">Choose an admin section.</SheetDescription>
                      <AdminWordmark name={restaurantName} logo={logo} />
                    </SheetHeader>
                    <div className="p-3"><LayoutGroup id="admin-drawer">
                      <AdminNavigation expanded lowStock={stock.count} activeOrders={orders?.length} onNavigate={() => setDrawerOpen(false)} />
                    </LayoutGroup></div>
                    <div className="mt-auto flex items-start gap-2 border-t border-border-subtle p-3">
                      <div className="grid min-w-0 flex-1 gap-2">{profile}</div>
                      <ThemeToggle menuPosition="above" />
                    </div>
                  </SheetContent>
                </Sheet>
                <Button type="button" variant="quiet" className="hidden size-11 px-0 md:inline-flex" aria-label="Toggle sidebar"
                  aria-pressed={railExpanded ?? undefined}
                  onClick={() => setRailExpanded((value) => !(value ?? window.matchMedia("(min-width: 80rem)").matches))}>
                  <PanelLeft aria-hidden="true" className="size-4" />
                </Button>
                <div className="min-w-0 text-sm font-semibold">
                  <span className="block truncate sm:inline" title={restaurantName}>{restaurantName}</span>
                  <span aria-hidden="true" className="mx-2 hidden text-muted-foreground sm:inline">&middot;</span>
                  <span className="block truncate text-xs text-muted-foreground sm:inline sm:text-sm">{pageName}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <AdminFeatureSlots slots={featureSlots} />
                <LiveIndicator lastSyncedAt={lastSyncedAt} failed={failed} compact />
                <ThemeToggle />
                <details className="group relative">
                  <summary aria-label="Admin account menu" className="flex min-h-11 min-w-11 cursor-pointer list-none items-center gap-1.5 rounded-control px-1.5 text-sm hover:bg-muted [&::-webkit-details-marker]:hidden">
                    <span className="grid size-7 place-items-center rounded-full bg-warning-subtle text-xs font-bold text-accent-text" aria-hidden="true">{initials}</span>
                    <span className="hidden sm:inline">Admin</span>
                    <ChevronDown aria-hidden="true" className="hidden size-3.5 text-muted-foreground sm:block" />
                  </summary>
                  <div className="absolute top-full right-0 z-20 mt-2 grid w-44 gap-2 rounded-surface border border-border bg-card p-3 shadow-overlay">{profile}</div>
                </details>
              </div>
            </header>
            <main id="main-content" tabIndex={-1} className="mx-auto max-w-[100rem] px-4 py-5 sm:px-5 lg:px-7 lg:py-6 print:max-w-none print:p-0">
              <AdminChartScope pathname={pathname}>
                <PageTransition className={cn("admin-page space-y-5", page.alternate && "admin-page-alternate")}>{children}</PageTransition>
              </AdminChartScope>
            </main>
          </div>
        </div>
      </MotionProvider>
    </AdminSyncContext.Provider>
  );
}
