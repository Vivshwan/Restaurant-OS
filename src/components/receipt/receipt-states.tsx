"use client";

import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export function ReceiptLoading() {
  return <p data-receipt-page role="status" className="mx-auto max-w-lg p-6 text-sm text-muted-foreground">Loading bill…</p>;
}

export function ReceiptError({ retry }: { retry: () => void }) {
  return (
    <div data-receipt-page className="receipt-paper mx-auto max-w-lg p-4">
      <ErrorState title="Bill unavailable" description="We could not load this bill. Try again.">
        <Button type="button" onClick={retry}>Try again</Button>
      </ErrorState>
    </div>
  );
}
