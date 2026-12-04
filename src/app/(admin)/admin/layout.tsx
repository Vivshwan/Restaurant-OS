import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { LogoutButton } from "@/components/shared/logout-button";
import { auth } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = (await auth())?.user;
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");

  return (
    <AdminShell userName={user.name || user.email || ""} logout={<LogoutButton />}>{children}</AdminShell>
  );
}
