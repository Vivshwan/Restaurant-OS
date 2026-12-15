import { SearchX } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ title, description, children, illustrate = false }: {
  title: string;
  description?: string;
  children?: ReactNode;
  illustrate?: boolean;
}) {
  return (
    <section className="grid justify-items-start gap-2 rounded-surface border border-border bg-card p-5 sm:p-6">
      {illustrate && <SearchX aria-hidden="true" className="motion-state-illustration size-6 text-accent-text" />}
      <h2 className="text-panel">{title}</h2>
      {description && <p className="max-w-copy text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}
