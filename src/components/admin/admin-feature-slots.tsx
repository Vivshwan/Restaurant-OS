import { Fragment, type ReactNode } from "react";
import { adminFeatures } from "@/config/features";

export type AdminFeatureContent = Partial<Record<keyof typeof adminFeatures, ReactNode>>;

export function AdminFeatureSlots({ slots }: { slots?: AdminFeatureContent }) {
  if (!slots) return null;
  return (Object.keys(slots) as (keyof typeof adminFeatures)[]).map((feature) => (
    adminFeatures[feature] && slots[feature] ? <Fragment key={feature}>{slots[feature]}</Fragment> : null
  ));
}
