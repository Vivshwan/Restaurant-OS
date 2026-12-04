import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PrintButton } from "@/components/admin/print-button";
import { AdminPageHeader } from "@/components/admin/admin-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { getAdminTables, getTableQrCodes } from "@/services/table.service";
import styles from "./print.module.css";

export const metadata: Metadata = { title: "Print table QR codes" };
export const dynamic = "force-dynamic";

export default async function PrintTablesPage() {
  const restaurant = await getAdminRestaurant();
  const codes = restaurant ? await getTableQrCodes(restaurant.id, await getAdminTables(restaurant.id)) : null;

  return (
    <section className={styles.sheet}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 print:hidden">
        {restaurant ? <AdminPageHeader title="Print table QR codes" restaurantName={restaurant.name} /> : <PageHeader title="Print table QR codes" />}
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/admin/tables">Back to tables</Link></Button>
          {!!codes?.length && <PrintButton />}
        </div>
      </div>
      {!restaurant && <EmptyState title="No restaurant assigned" description="Use an admin account assigned to a restaurant." />}
      {restaurant && !codes && <EmptyState title="QR codes unavailable" description="Set NEXT_PUBLIC_APP_URL to your app’s public URL." />}
      {codes?.length === 0 && <EmptyState title="No tables to print" />}
      {!!codes?.length && (
        <div className={styles.grid}>
          {codes.map((code) => (
            <figure key={code.id} className={styles.code}>
              <Image unoptimized src={code.png} width={160} height={160} loading="eager" alt={`QR code for Table ${code.number}`} />
              <figcaption><strong>Table {code.number}</strong><span>{restaurant?.name}</span></figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
