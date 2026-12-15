"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";

let played = false;

export function HomeEntrance(props: ComponentProps<"section">) {
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (played || !section.current) return;
    played = true;
    section.current.dataset.entrance = "ready";
  }, []);
  return <section {...props} ref={section} />;
}
