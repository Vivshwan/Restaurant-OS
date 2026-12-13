"use client";

import { GuestTheme } from "@/components/customer/guest-theme";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function OrderError({ reset }: { reset: () => void }) {
  return (
    <GuestTheme className="min-h-dvh px-4 py-10">
      <div className="mx-auto max-w-112">
        <ErrorState title="Order details couldn’t load" description="Check your connection and try again.">
          <Button type="button" onClick={reset}>Retry</Button>
        </ErrorState>
      </div>
    </GuestTheme>
  );
}
