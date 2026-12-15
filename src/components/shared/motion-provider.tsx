"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { motion } from "@/config/theme";

const loadInteractionFeatures = () => import("./motion-layout").then(({ default: features }) => features);

export function MotionProvider({ children, layout = false }: { children: ReactNode; layout?: boolean }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={layout && motion.enabled ? loadInteractionFeatures : domAnimation} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
