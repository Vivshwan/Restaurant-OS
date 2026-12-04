"use client";

import { PublicProblem } from "@/components/shared/public-problem";
import { PublicShell } from "@/components/shared/public-shell";
import "./globals.css";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <PublicShell>
          <main id="main-content" tabIndex={-1}><PublicProblem retry={reset} /></main>
        </PublicShell>
      </body>
    </html>
  );
}
