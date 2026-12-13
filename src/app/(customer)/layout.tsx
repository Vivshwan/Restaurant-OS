import type { ReactNode } from "react";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return <main className="min-h-dvh pb-12 [&:has(>.guest-theme)]:pb-0">{children}</main>;
}
