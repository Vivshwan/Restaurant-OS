import { notFound } from "next/navigation";
import { ActiveOrderBanner } from "@/components/customer/active-order-banner";
import { CustomerMenu } from "@/components/customer/customer-menu";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMenu } from "@/services/menu.service";

export default async function TablePage({ params }: {
  params: Promise<{ restaurantId: string; tableId: string }>;
}) {
  const { restaurantId, tableId } = await params;
  const table = await prisma.table.findUnique({
    where: { restaurantId_id: { restaurantId, id: tableId } },
    select: { number: true, restaurant: { select: { name: true, taxPercent: true } } },
  });

  if (!table?.restaurant) notFound();

  const [menu, session] = await Promise.all([getMenu(restaurantId), auth()]);
  const profile = session?.user.id
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { name: true, phone: true },
      })
    : null;

  return (
    <>
      <header className="mx-auto max-w-5xl px-5 pt-6 sm:px-8 sm:pt-9">
        <div className="flex items-start justify-between gap-4 border-y-4 border-double border-primary/45 py-4 sm:items-center sm:py-5">
          <h1 className="min-w-0 wrap-break-word font-display text-section text-primary sm:text-display">{table.restaurant.name}</h1>
          <p className="grid min-w-16 shrink-0 justify-items-center self-stretch border-l border-border pl-3 text-primary sm:pl-5">
            <span className="text-meta">Table</span>
            <span className="font-display text-section tabular-nums">{table.number}</span>
          </p>
        </div>
      </header>
      <ActiveOrderBanner restaurantId={restaurantId} tableId={tableId} />
      <CustomerMenu key={JSON.stringify([restaurantId, tableId])} categories={menu} restaurantId={restaurantId} tableId={tableId}
        taxPercent={table.restaurant.taxPercent.toNumber()}
        initialGuest={{ name: profile?.name ?? "", phone: profile?.phone ?? "" }}
      />
    </>
  );
}
