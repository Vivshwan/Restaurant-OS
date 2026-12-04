"use client";

import { PublicProblem } from "@/components/shared/public-problem";
import { PublicShell } from "@/components/shared/public-shell";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PublicShell>
      <main id="main-content" tabIndex={-1}><PublicProblem retry={reset} /></main>
    </PublicShell>
  );
}
