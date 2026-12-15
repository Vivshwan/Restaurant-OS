import { Utensils } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import type { ReactNode } from "react";
import { SkipLink } from "@/components/shared/skip-link";

const navigationLink = "inline-flex min-h-11 min-w-11 items-center rounded-control text-sm font-semibold text-accent underline-offset-4 hover:underline";

export function PublicShell({ children, accountAction }: { children: ReactNode; accountAction?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-x-3 px-5 sm:px-8 lg:px-12">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 rounded-control font-semibold tracking-tight text-accent-text">
            <span className="grid size-8 place-items-center rounded-detail border border-primary/30">
              <Utensils className="size-4" aria-hidden="true" />
            </span>
            Restaurant-OS
          </Link>
          <div className="flex items-center gap-2">
            {accountAction ?? (
              <nav aria-label="Account" className="flex items-center gap-3 sm:gap-6">
                <Link href="/login" className={navigationLink}>Log in</Link>
                <Link href="/signup" className={navigationLink}>Create account</Link>
              </nav>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      {children}
      <footer className="mt-auto border-t border-border bg-card">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 px-5 py-2 sm:px-8 lg:px-12">
          <p className="text-sm font-semibold text-muted-foreground">Restaurant-OS</p>
          <Link href="/#view-menu" className={navigationLink}>How ordering works</Link>
        </div>
      </footer>
    </div>
  );
}
