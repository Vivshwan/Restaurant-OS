import type { ReactNode } from "react";
import { PublicShell } from "@/components/shared/public-shell";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <PublicShell>
      <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 py-8 sm:py-12">
        {children}
      </main>
    </PublicShell>
  );
}
