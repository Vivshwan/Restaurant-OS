import type { Config } from "tailwindcss";

export default {
  theme: {
    extend: {
      borderRadius: {
        detail: "var(--radius-detail)",
        control: "var(--radius-control)",
        surface: "var(--radius-surface)",
        overlay: "var(--radius-overlay)",
      },
      boxShadow: { overlay: "var(--shadow-overlay)" },
      maxWidth: { copy: "70ch" },
    },
  },
} satisfies Config;
