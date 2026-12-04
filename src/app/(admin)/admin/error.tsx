"use client";

import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <ErrorState title="This admin page couldn’t load" description="Try loading this section again.">
      <Button type="button" onClick={reset}>Reload section</Button>
    </ErrorState>
  );
}
