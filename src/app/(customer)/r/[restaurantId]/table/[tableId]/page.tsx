import { existsSync } from "node:fs";
import { join } from "node:path";
import { Armchair, CreditCard, LockKeyhole, Utensils } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ActiveOrderBanner } from "@/components/customer/active-order-banner";
import { CustomerMenu } from "@/components/customer/customer-menu";
import { GuestTheme } from "@/components/customer/guest-theme";
import { tableLabel } from "@/components/customer/table-chip";
import { TableHeader } from "@/components/customer/table-header";
import { WelcomeVerification } from "@/components/customer/welcome-verification";
import { requirePhoneAt } from "@/config/auth";
import { brand } from "@/config/brand";
import { auth } from "@/lib/auth";
import { getCheckoutProfile } from "@/lib/customer-session";
import { prisma } from "@/lib/prisma";
import { getMenu } from "@/services/menu.service";

function availableAsset(...paths: string[]) {
  return paths.find((path) => existsSync(join(process.cwd(), "public", path.slice(1))));
}

export default async function TablePage({ params }: {
  params: Promise<{ restaurantId: string; tableId: string }>;
}) {
  const { restaurantId, tableId } = await params;
  const table = await prisma.table.findUnique({
    where: { restaurantId_id: { restaurantId, id: tableId } },
    select: { number: true, restaurant: { select: { name: true, taxPercent: true } } },
  });

  if (!table?.restaurant) notFound();

  const profile = await getCheckoutProfile(await auth());
  const { number, restaurant } = table;
  const logo = availableAsset(brand.logo, brand.logoFallback);
  const header = <TableHeader name={restaurant.name || brand.name} number={number} logo={logo} />;

  if (requirePhoneAt === "entry" && !profile.canOrder) {
    const banner = availableAsset(brand.welcomeBanner, brand.welcomeBannerFallback);
    return (
      <GuestTheme className="guest-welcome flex min-h-dvh flex-col">
        {header}
        <section className="relative isolate mx-auto flex min-h-51 w-full max-w-3xl items-center overflow-hidden border-y border-primary/40 px-4 py-7 sm:min-h-64 sm:px-6">
          {banner ? (
            <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-[66%] overflow-hidden opacity-(--welcome-photo-opacity) mask-[linear-gradient(to_right,transparent_6%,var(--foreground)_52%)]">
              <Image src={banner} alt="" fill sizes="(min-width: 768px) 507px, 66vw" loading="eager"
                className={banner === brand.welcomeBannerFallback
                  ? "origin-[88%_52%] scale-[2.4] object-cover object-[88%_52%]"
                  : "object-cover object-right"} />
            </div>
          ) : (
            <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 flex w-3/5 items-center justify-end bg-card pr-4 sm:pr-14">
              <span className="grid size-36 place-items-center rounded-full border-4 border-double border-primary/60 bg-warning-subtle sm:size-48">
                <Utensils className="size-14 text-accent-text" strokeWidth={1.25} />
              </span>
            </div>
          )}
          <div className="w-fit max-w-[75%] py-2 pr-2">
            <h1 className="font-display text-4xl leading-none font-semibold text-accent-text sm:text-5xl">Welcome to<br />{tableLabel(number)}</h1>
            <p className="mt-2 text-xs tracking-wide text-muted-foreground uppercase">Dine-in ordering</p>
          </div>
        </section>
        <div className="mx-auto w-full max-w-xl px-4 py-4 sm:px-6 sm:py-6">
          <WelcomeVerification initialName={profile.name} />
        </div>
        <footer className="mt-auto border-t border-border bg-card px-4 py-3">
          <ul className="mx-auto flex max-w-xl flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5"><Armchair aria-hidden="true" className="size-4 text-accent-text" />Order from your seat</li>
            <li className="flex items-center gap-1.5"><LockKeyhole aria-hidden="true" className="size-4 text-accent-text" />Secure one-time code</li>
            <li className="flex items-center gap-1.5"><CreditCard aria-hidden="true" className="size-4 text-accent-text" />Pay at the table</li>
          </ul>
        </footer>
      </GuestTheme>
    );
  }

  return (
    <CustomerMenu key={JSON.stringify([restaurantId, tableId])} categories={await getMenu(restaurantId)}
      restaurantId={restaurantId} restaurantName={restaurant.name} tableId={tableId} tableNumber={number} taxPercent={restaurant.taxPercent.toNumber()} profile={profile}>
      {header}
      <ActiveOrderBanner restaurantId={restaurantId} tableId={tableId} />
    </CustomerMenu>
  );
}
