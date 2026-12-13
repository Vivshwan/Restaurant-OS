"use client";

import { useParams } from "next/navigation";
import CustomerError from "@/app/(customer)/error";
import { GuestTheme } from "@/components/customer/guest-theme";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function TableError({ reset }: { reset: () => void }) {
  const { orderId } = useParams<{ orderId?: string }>();
  if (orderId) return <CustomerError reset={reset} />;

  return (
    <GuestTheme className="min-h-dvh px-4 py-6">
      <div className="mx-auto max-w-xl">
        <ErrorState title="This table couldn’t load" description="Check your connection and try again.">
          <Button type="button" onClick={reset}>Retry</Button>
        </ErrorState>
      </div>
    </GuestTheme>
  );
}
