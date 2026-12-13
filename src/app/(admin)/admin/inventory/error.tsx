"use client";

import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function InventoryError({ reset }: { reset: () => void }) {
  return <ErrorState title="Could not open inventory" description="Try loading the inventory workspace again.">
    <Button variant="outline" onClick={reset}>Retry</Button>
  </ErrorState>;
}
