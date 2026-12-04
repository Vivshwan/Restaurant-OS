export function SkipLink({ target = "main-content", label = "Skip to content" }: { target?: string; label?: string }) {
  return (
    <a href={`#${target}`} className="sr-only z-[70] min-h-11 items-center rounded-control border border-control-border bg-card px-4 py-3 text-sm font-semibold text-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:flex">
      {label}
    </a>
  );
}
