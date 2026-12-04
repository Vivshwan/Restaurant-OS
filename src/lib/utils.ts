import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const mergeClasses = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["detail", "control", "surface", "overlay"],
      text: ["display", "section", "page", "panel", "meta"],
      shadow: ["overlay"],
    },
    classGroups: {
      "max-w": ["max-w-copy"],
    },
  },
});

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

export function cn(...inputs: ClassValue[]) {
  return mergeClasses(clsx(inputs));
}

export function formatINR(amount: number) {
  return inrFormatter.format(amount);
}
