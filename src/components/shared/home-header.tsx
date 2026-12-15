"use client";

import { useEffect, useState, type ReactNode } from "react";

export function HomeHeader({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return <header data-scrolled={scrolled} className="motion-home-header sticky top-0 z-30 border-b border-border bg-card">{children}</header>;
}
