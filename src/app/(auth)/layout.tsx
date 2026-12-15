import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { GuestTheme } from "@/components/customer/guest-theme";
import { AuthBackground } from "@/components/shared/auth-background";
import { AuthHeader } from "@/components/shared/auth-header";
import { SkipLink } from "@/components/shared/skip-link";
import { brand } from "@/config/brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const photo = existsSync(join(process.cwd(), "public", brand.authBackground.slice(1))) ? brand.authBackground : undefined;

  return (
    <GuestTheme className="relative isolate flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_88%_15%,var(--glow),transparent_44%),radial-gradient(ellipse_at_12%_95%,var(--glow-soft),transparent_46%)]">
      {photo && <AuthBackground src={photo} />}
      <SkipLink />
      <AuthHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col justify-center px-4 py-7 sm:px-5 sm:py-10">
        {children}
      </main>
    </GuestTheme>
  );
}
