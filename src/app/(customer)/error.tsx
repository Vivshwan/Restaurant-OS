"use client";

import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function CustomerError({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-5 pt-8 sm:px-8">
      <h1 className="mb-4 font-display text-section text-accent-text">This page couldn’t load</h1>
      <ErrorState title="Table details are unavailable" description="Check your connection, then reload this page.">
        <Button type="button" onClick={reset}>Reload table page</Button>
      </ErrorState>
    </div>
  );
}
