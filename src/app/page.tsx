import { ArrowRight, CreditCard, QrCode, Sparkles, Star, Utensils } from "lucide-react";
import Link from "next/link";
import { DishImage } from "@/components/customer/dish-image";
import { HomeEntrance } from "@/components/shared/home-entrance";
import { HomeHeroImage } from "@/components/shared/home-hero-image";
import { LogoutButton } from "@/components/shared/logout-button";
import { MotionProvider } from "@/components/shared/motion-provider";
import { PressScale, Stagger, StaggerItem } from "@/components/shared/motion-reveal";
import { Price } from "@/components/shared/price";
import { HomeShell, homeWidth } from "@/components/shared/home-shell";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logServerError } from "@/lib/server-log";
import { getMenu } from "@/services/menu.service";

const orderingSteps = [
  { icon: QrCode, title: "Scan the table QR", description: "Scan the code at your table with your phone camera." },
  { icon: Utensils, title: "Place your order", description: "Browse the menu, customise your dish, and send your order to the kitchen." },
  { icon: CreditCard, title: "Pay when ready", description: "Pay securely online with UPI, card or netbanking when you are ready." },
  { icon: Star, title: "Rate your visit", description: "Tell us how your meal went." },
];

async function getHomeRestaurant() {
  try {
    return await prisma.restaurant.findFirst({
      where: { name: brand.name },
      orderBy: { id: "asc" },
      select: { id: true, address: true, phone: true },
    });
  } catch (cause) {
    logServerError("Could not load home restaurant", cause);
    return null;
  }
}

async function getHomeDishes(restaurantId: string) {
  const menu = await getMenu(restaurantId).catch((cause) => {
    logServerError("Could not load home menu", cause);
    return [];
  });
  const availableItems = menu.flatMap(({ items }) => items.filter(({ isAvailable }) => isAvailable));
  const available = new Map(availableItems.map((item) => [item.id, item]));
  if (!available.size) return { title: "On the menu", items: [] };

  const ranked = await prisma.orderItem.groupBy({
    by: ["menuItemId"],
    where: {
      menuItemId: { in: [...available.keys()] },
      order: { restaurantId, status: "COMPLETED", payments: { some: { status: "PAID" } } },
    },
    _sum: { quantity: true },
    orderBy: [{ _sum: { quantity: "desc" } }, { menuItemId: "asc" }],
    take: 6,
  }).catch((cause) => {
    logServerError("Could not rank home dishes", cause);
    return [];
  });

  if (!ranked.length) return { title: "On the menu", items: availableItems.slice(0, 6) };
  return {
    title: "Popular dishes",
    items: ranked.flatMap(({ menuItemId }) => available.get(menuItemId) ?? []),
  };
}

export default async function HomePage() {
  const [session, restaurant] = await Promise.all([auth(), getHomeRestaurant()]);
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";
  const dishes = restaurant ? await getHomeDishes(restaurant.id) : null;

  return (
    <MotionProvider><HomeShell restaurant={restaurant} isAdmin={isAdmin} accountAction={user ? <LogoutButton /> : undefined}>
      <main id="main-content" tabIndex={-1} className={homeWidth}>
        <HomeEntrance aria-labelledby="home-heading" className="home-hero grid items-center gap-8 py-9 sm:gap-10 sm:py-12 lg:grid-cols-2 lg:gap-[4vw] lg:py-[3.5vw]">
          <div className="min-w-0">
            <p className="motion-hero-chip inline-flex items-center gap-1.5 rounded-full border border-border bg-warning-subtle px-3 py-1.5 text-xs font-semibold text-accent-text">
              <Sparkles aria-hidden="true" className="size-3.5" />Contactless dining
            </p>
            <h1 id="home-heading" className="mt-4 font-display text-[clamp(2.55rem,4.9vw,5.9rem)] leading-[0.98] font-medium tracking-[-0.025em]">
              <span className="motion-hero-title block text-accent-text">Good food, right</span>{" "}
              <span className="motion-hero-title motion-hero-title-next block">to your table.</span>
            </h1>
            <p className="motion-hero-description mt-4 max-w-[44ch] text-base leading-relaxed text-muted-foreground sm:mt-5 lg:text-lg">
              Browse the menu, order from your seat, and get back to the good company.
            </p>
            <div className="motion-hero-actions mt-6 flex flex-wrap gap-3 sm:mt-7">
              <Button asChild className="motion-press motion-hero-sweep">
                {isAdmin ? (
                  <Link href="/admin/dashboard"><PressScale className="inline-flex items-center gap-2">Open dashboard <ArrowRight aria-hidden="true" className="size-4" /></PressScale></Link>
                ) : (
                  <a href="#view-menu"><PressScale className="inline-flex items-center gap-2">View menu <ArrowRight aria-hidden="true" className="size-4" /></PressScale></a>
                )}
              </Button>
              <Button asChild variant="outline"><a href="#view-menu">Learn more</a></Button>
            </div>
          </div>
          <HomeHeroImage />
        </HomeEntrance>

        <section aria-labelledby="view-menu" className="border-t border-border py-8 sm:py-10 lg:py-12">
          <h2 id="view-menu" tabIndex={-1} className="w-fit scroll-mt-24 rounded-detail font-display text-section sm:text-[2rem]">
            How ordering works
          </h2>
          <Stagger ordered className="mt-4 grid list-none gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {orderingSteps.map(({ icon: Icon, title, description }, index) => (
              <StaggerItem key={title} index={index} className="motion-card-lift min-w-0 rounded-surface border border-border bg-card p-4 lg:p-5">
                <span aria-hidden="true" className="grid size-11 place-items-center rounded-control border border-control-border bg-warning-subtle text-accent-text">
                  <Icon className="size-5" strokeWidth={1.6} />
                </span>
                <h3 className="mt-3 text-base font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {!!dishes?.items.length && (
          <section aria-labelledby="home-dishes" className="border-t border-border py-8 sm:py-10 lg:py-12">
            <h2 id="home-dishes" className="font-display text-section sm:text-[2rem]">{dishes.title}</h2>
            <Stagger className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
              {dishes.items.map((item, index) => (
                <StaggerItem key={item.id} index={index} className="motion-card-lift min-w-0 overflow-hidden rounded-surface border border-border bg-card">
                  <DishImage src={item.imageUrl} landscape />
                  <div className="space-y-1.5 p-3 sm:p-4">
                    <span className="inline-block rounded-detail bg-warning-subtle px-2 py-1 text-xs font-medium wrap-break-word text-accent-text">
                      {item.badge || (item.isVeg ? "Vegetarian" : "Non-vegetarian")}
                    </span>
                    <h3 className="wrap-break-word text-base leading-tight font-semibold">{item.name}</h3>
                    <p className="text-sm font-semibold text-accent-text">{!!item.variants.length && "From "}<Price amount={item.fromPrice} /></p>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        )}
      </main>
    </HomeShell></MotionProvider>
  );
}
