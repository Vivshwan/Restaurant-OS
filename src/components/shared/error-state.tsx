import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function ErrorState({ title, description, children }:
  { title: string; description: string; children?: ReactNode }) {
  return (
    <section className="space-y-3 rounded-surface border border-border bg-card p-5 sm:p-6">
      <div role="alert" className="flex items-start gap-3">
        <CircleAlert aria-hidden="true" className="error-state-illustration mt-0.5 size-5 shrink-0 text-destructive" />
        <div className="min-w-0 space-y-1">
          <h2 className="text-panel">{title}</h2>
          <p className="max-w-copy text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
