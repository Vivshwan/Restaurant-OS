"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeMark } from "@/components/shared/home-mark";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

export function AuthHeader() {
  const pathname = usePathname();
  const isSignup = pathname === "/signup";

  return (
    <header className="border-b border-control-border bg-card">
      <div className="mx-auto flex min-h-16 w-full max-w-[120rem] items-center justify-between gap-3 px-4 py-2 sm:px-8">
        <Link href="/" className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-control sm:gap-2.5">
          <HomeMark className="size-8 sm:size-9" />
          <span className="whitespace-nowrap font-display text-xl font-semibold text-primary sm:text-2xl">Restaurant-OS</span>
          <span className="ml-2 hidden border-l border-border pl-4 text-sm text-muted-foreground md:inline">{brand.name}</span>
        </Link>
        <nav aria-label="Account" className="flex shrink-0 items-center gap-3">
          <Link href="/login" aria-current={!isSignup ? "page" : undefined}
            className={cn("min-h-11 min-w-11 items-center justify-center rounded-control px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline",
              isSignup ? "inline-flex" : "hidden sm:inline-flex")}>
            Log in
          </Link>
          <Button asChild variant="outline" className={cn("px-3 sm:px-4", isSignup && "hidden sm:inline-flex")}>
            <Link href="/signup" aria-current={isSignup ? "page" : undefined}>Create account</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
