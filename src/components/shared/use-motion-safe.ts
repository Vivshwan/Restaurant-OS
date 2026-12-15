"use client";

import { useSyncExternalStore } from "react";
import { motion } from "@/config/theme";

const preference = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(preference);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
const motionAllowed = () => motion.enabled && !window.matchMedia(preference).matches;
const serverSnapshot = () => false;

export function useMotionSafe() {
  return useSyncExternalStore(subscribe, motionAllowed, serverSnapshot);
}
