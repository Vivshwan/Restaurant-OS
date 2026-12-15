"use client";

import Image from "next/image";
import { useState } from "react";
import { HomeMark } from "@/components/shared/home-mark";
import { brand } from "@/config/brand";

export function HomeHeroImage() {
  const [failed, setFailed] = useState(false);

  return (
    <div className="motion-hero-photo relative rounded-overlay border border-control-border bg-card p-2">
      <div className="relative grid aspect-[964/696] place-items-center overflow-hidden rounded-control bg-background">
        <div aria-hidden="true" className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,var(--warning-subtle),transparent_68%)]">
          <HomeMark className="size-24 sm:size-36" />
        </div>
        {!failed && (
          <Image
            src={brand.heroDining}
            alt="A server sets down grilled paneer, greens, and lime beside naan at a dining table."
            fill
            preload
            sizes="(min-width: 1920px) 716px, (min-width: 1024px) 38vw, (min-width: 640px) calc(100vw - 5rem), calc(100vw - 4rem)"
            className="object-cover"
            onError={() => setFailed(true)}
          />
        )}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-decorative-gold"
          viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="currentColor">
          <path vectorEffect="non-scaling-stroke" d="M2 8V3h6m84 0h6v5M2 92v5h6m84 0h6v-5" />
        </svg>
      </div>
    </div>
  );
}
