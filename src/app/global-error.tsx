"use client";

import { PublicProblem } from "@/components/shared/public-problem";
import { ThemeScript } from "@/components/shared/theme-script";
import { PublicShell } from "@/components/shared/public-shell";
import "./globals.css";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><ThemeScript /></head>
      <body>
        <PublicShell>
          <main id="main-content" tabIndex={-1}><PublicProblem retry={reset} /></main>
        </PublicShell>
      </body>
    </html>
  );
}
