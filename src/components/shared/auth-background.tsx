"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function AuthBackground({ src }: { src: string }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");
  if (status === "failed") return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      <Image src={src} alt="" fill preload sizes="100vw"
        className={cn("object-cover", status === "loading" ? "opacity-0" : "opacity-(--auth-photo-opacity)")}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("failed")}
      />
      <div className="absolute inset-0 bg-(--auth-overlay)" />
    </div>
  );
}
