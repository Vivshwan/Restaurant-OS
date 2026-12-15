import { Clock3, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { GuestTheme } from "@/components/customer/guest-theme";
import { HomeHeader } from "@/components/shared/home-header";
import { PressScale } from "@/components/shared/motion-reveal";
import { HomeMark } from "@/components/shared/home-mark";
import { HomeNavigationDrawer } from "@/components/shared/home-navigation-drawer";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { SkipLink } from "@/components/shared/skip-link";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";

export const homeWidth = "mx-auto w-[calc(100%-2.5rem)] max-w-[95rem] sm:w-[calc(100%-4rem)] lg:w-4/5";
const navigationLink = "inline-flex min-h-11 min-w-11 items-center rounded-control px-2 text-sm font-medium underline-offset-4 hover:underline";
const contactLink = "inline-flex min-h-11 min-w-11 items-center gap-2 rounded-control break-all underline-offset-4 hover:underline";

function Wordmark() {
  return (
    <Link href="/" className="inline-flex min-h-11 w-fit min-w-0 items-center gap-2 rounded-control text-accent-text">
      <HomeMark />
      <span className="min-w-0">
        <span className="block font-display text-xl leading-tight font-semibold sm:text-2xl">Restaurant-OS</span>
        <span className="block text-xs leading-tight tracking-widest text-muted-foreground uppercase">{brand.name}</span>
      </span>
    </Link>
  );
}

export function HomeShell({ children, restaurant, accountAction, isAdmin }: {
  children: ReactNode; restaurant: { address: string; phone: string } | null; accountAction?: ReactNode; isAdmin: boolean;
}) {
  const phone = brand.contactPhone?.trim() || restaurant?.phone.trim();
  const address = brand.address?.trim() || restaurant?.address.trim();

  const accountLinks = accountAction ? (
    <>
      <Button asChild className="motion-press">
        {isAdmin ? <Link href="/admin/dashboard"><PressScale>Open dashboard</PressScale></Link> : <a href="#view-menu"><PressScale>View menu</PressScale></a>}
      </Button>
      {accountAction}
    </>
  ) : (
    <>
      <Link href="/login" className={navigationLink}>Log in</Link>
      <Button asChild className="motion-press"><Link href="/signup"><PressScale>Create account</PressScale></Link></Button>
    </>
  );

  const account = <div className="flex items-center gap-2 sm:gap-3">{accountLinks}</div>;

  return (
    <GuestTheme className="motion-stage flex min-h-dvh flex-col bg-[radial-gradient(ellipse_34rem_26rem_at_95%_8%,var(--glow),transparent),radial-gradient(ellipse_30rem_32rem_at_0%_51%,var(--glow-soft),transparent)]">
      <SkipLink />
      <HomeHeader>
        <div className={`${homeWidth} grid min-h-17 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2 lg:grid-cols-[1fr_auto_1fr]`}>
          <Wordmark />
          <nav aria-label="Main navigation" className="hidden items-center gap-4 text-muted-foreground lg:flex xl:gap-7">
            <a href="#view-menu" className={navigationLink}>Menu</a>
            <a href="#view-menu" className={navigationLink}>How it works</a>
          </nav>
          <div className="flex items-center gap-1 justify-self-end lg:hidden"><ThemeToggle /><HomeNavigationDrawer account={account} /></div>
          <div className="hidden items-center gap-2 justify-self-end lg:flex">{account}<ThemeToggle /></div>
        </div>
      </HomeHeader>
      {children}
      <footer className="mt-auto border-t border-border bg-card">
        <div className={`${homeWidth} grid gap-5 py-8 sm:grid-cols-[1fr_auto] sm:items-start`}>
          <div className="min-w-0 space-y-3">
            <Wordmark />
            {(address || brand.openingHours || phone || brand.contactEmail) && (
              <address className="grid max-w-md gap-x-4 text-sm text-muted-foreground not-italic">
                {address && <p className="flex items-start gap-2 py-1"><MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-text" />{address}</p>}
                {brand.openingHours && <p className="flex items-start gap-2 py-1"><Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-text" />{brand.openingHours}</p>}
                {phone && <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className={contactLink}><Phone aria-hidden="true" className="size-4 shrink-0 text-accent-text" />{phone}</a>}
                {brand.contactEmail && <a href={`mailto:${brand.contactEmail}`} className={contactLink}><Mail aria-hidden="true" className="size-4 shrink-0 text-accent-text" />{brand.contactEmail}</a>}
              </address>
            )}
          </div>
          <nav aria-label="Footer account" className="flex flex-wrap items-center gap-2 sm:justify-end sm:gap-3">
            {accountLinks}
          </nav>
        </div>
      </footer>
    </GuestTheme>
  );
}
