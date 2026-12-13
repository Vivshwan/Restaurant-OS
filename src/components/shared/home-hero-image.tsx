"use client";

import Image from "next/image";
import { useState } from "react";
import { HomeMark } from "@/components/shared/home-mark";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

export function HomeHeroImage() {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">("loading");

  return (
    <div className="rounded-overlay border border-control-border bg-card p-2 shadow-[0_10px_36px_#d7ae4626]">
      <div className="relative grid aspect-[964/696] place-items-center overflow-hidden rounded-control bg-background">
        <div aria-hidden="true" className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,var(--warning-subtle),transparent_68%)]">
          <HomeMark className="size-24 sm:size-36" />
        </div>
        {status !== "failed" && (
          <Image
            src={brand.heroDining}
            alt="A server sets down grilled paneer, greens, and lime beside naan at a dining table."
            fill
            preload
            sizes="(min-width: 1920px) 716px, (min-width: 1024px) 38vw, (min-width: 640px) calc(100vw - 5rem), calc(100vw - 4rem)"
            className={cn("object-cover", status !== "loaded" && "opacity-0")}
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("failed")}
          />
        )}
      </div>
    </div>
  );
}
