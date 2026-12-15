import type { ReactNode } from "react";
import { PageTransition } from "@/components/shared/page-transition";

export default function OrderTemplate({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
