import { LoaderCircle } from "lucide-react";

export function Loader({ label = "Loading" }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2">
      <LoaderCircle className="shared-loader-icon size-4 motion-safe:animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}
