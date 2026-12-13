import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { LogoutButton } from "@/components/shared/logout-button";
import { brand } from "@/config/brand";
import { getAdminRestaurant } from "@/lib/admin-restaurant";
import { auth } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = (await auth())?.user;
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");
  const restaurant = await getAdminRestaurant();
  const logo = existsSync(join(process.cwd(), "public", brand.logo.slice(1))) ? brand.logo : undefined;

  return (
    <AdminShell userName={user.name || user.email || ""} restaurantName={restaurant?.name ?? brand.name} logo={logo}
      logout={<LogoutButton />}>{children}</AdminShell>
  );
}
