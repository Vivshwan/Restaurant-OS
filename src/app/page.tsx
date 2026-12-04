import { CreditCard, QrCode, Star, Utensils } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { LogoutButton } from "@/components/shared/logout-button";
import { PublicShell } from "@/components/shared/public-shell";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";

const orderingSteps = [
  { icon: QrCode, title: "Scan the table QR", description: "Open your phone camera and scan the code at your table to see the menu." },
  { icon: Utensils, title: "Place your order", description: "Pick your dishes, add any notes, and send your order to the kitchen." },
  { icon: CreditCard, title: "Pay when ready", description: "Pay from your phone or ask to settle at the counter." },
  { icon: Star, title: "Rate your visit", description: "Leave a quick rating and tell the restaurant how it went." },
];

export default async function HomePage() {
  const user = (await auth())?.user;
  const isAdmin = user?.role === "ADMIN";

  return (
    <PublicShell accountAction={user ? <LogoutButton /> : undefined}>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        <section className="grid items-center gap-7 py-9 sm:gap-10 sm:py-12 lg:grid-cols-2 lg:gap-14 lg:py-14">
          <div className="min-w-0">
            <h1 className="max-w-[13ch] font-display text-display text-primary sm:text-[3.5rem] sm:leading-[1.12] xl:text-[4.5rem]">
              Good food, right to your table.
            </h1>
            <p className="mt-4 max-w-[42ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
              {isAdmin
                ? "See what’s on order and keep table service moving from your dashboard."
                : "Browse the menu, order from your seat, and get back to the good company."}
            </p>
            <Button asChild className="mt-5 sm:mt-7">
              {isAdmin
                ? <Link href="/admin/dashboard">Open dashboard</Link>
                : <a href="#view-menu">View menu</a>}
            </Button>
          </div>
          <div className="landing-photo relative aspect-[1.65] overflow-hidden rounded-surface bg-muted lg:aspect-[1.38]">
            <Image
              src="/images/landing-table.webp"
              alt="A server sets a plate of grilled paneer, greens, and lime on a table beside naan."
              fill
              preload
              sizes="(min-width: 1280px) 565px, (min-width: 1024px) 46vw, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 2.5rem)"
              className="object-cover object-[center_57%]"
            />
          </div>
        </section>
        <section aria-labelledby="view-menu" className="border-t border-border py-7 sm:py-9">
          <h2 id="view-menu" tabIndex={-1} className="w-fit scroll-mt-5 rounded-detail font-display text-section text-primary">How ordering works</h2>
          <ol className="mt-4 grid gap-x-7 sm:grid-cols-2 lg:grid-cols-4">
            {orderingSteps.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex min-w-0 gap-3 border-b border-border py-3.5 last:border-b-0 sm:nth-last-2:border-b-0 lg:border-b-0">
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 max-w-copy text-sm text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </PublicShell>
  );
}
