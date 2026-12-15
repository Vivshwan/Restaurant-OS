export const themeChoices = ["light", "dark", "system"] as const;
export type ThemeChoice = (typeof themeChoices)[number];
export type ColorTheme = Exclude<ThemeChoice, "system">;

export const motion = { enabled: true };

export const themeConfig = {
  defaultTheme: "dark",
  enableSystem: true,
  disableTransitionOnChange: true,
  storageKey: "restaurant-os-theme",
  themeColors: { light: "#faf6ed", dark: "#101419", paper: "#ffffff" },
} satisfies {
  defaultTheme: ThemeChoice;
  enableSystem: boolean;
  disableTransitionOnChange: boolean;
  storageKey: string;
  themeColors: Record<ColorTheme | "paper", string>;
};
