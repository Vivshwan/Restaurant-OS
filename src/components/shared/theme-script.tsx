import { themeChoices, themeConfig, type ThemeChoice } from "@/config/theme";

// Serialized into the document head. Keep this function self-contained.
function prepareTheme(config: typeof themeConfig, choices: readonly ThemeChoice[]) {
  if (document.querySelector("meta[data-restaurant-theme]")) return;
  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const themeColor = document.createElement("meta");
  themeColor.name = "theme-color";
  themeColor.setAttribute("data-restaurant-theme", "");
  document.head.append(themeColor);
  let choice: ThemeChoice = config.defaultTheme;

  function restore() {
    try {
      const saved = localStorage.getItem(config.storageKey) as ThemeChoice | null;
      choice = saved && choices.includes(saved) ? saved : config.defaultTheme;
    } catch {
      // Keep the in-memory preference when storage is unavailable.
    }
  }

  function apply() {
    const resolved = choice === "system" ? (config.enableSystem && system.matches ? "dark" : "light") : choice;
    if (!root.classList.contains(resolved)) {
      if (config.disableTransitionOnChange && root.dataset.theme) {
        root.setAttribute("data-theme-changing", "");
      }
      root.classList.remove("light", "dark");
      root.classList.add(resolved);
      if (root.hasAttribute("data-theme-changing")) {
        // Commit the new colors before restoring transitions.
        void root.offsetWidth;
        root.removeAttribute("data-theme-changing");
      }
    }
    root.dataset.theme = choice;
    const pathname = location.pathname.replace(/\/$/, "");
    const paper = pathname.endsWith("/receipt") || pathname === "/admin/tables/print";
    root.toggleAttribute("data-paper-route", paper);
    const chromeTheme = paper ? "paper" : /^\/admin(?:\/|$)/.test(pathname) ? "dark" : resolved;
    themeColor.content = config.themeColors[chromeTheme];
    window.dispatchEvent(new Event("restaurant-theme-change"));
  }

  restore();
  apply();

  system.addEventListener("change", () => { if (choice === "system") apply(); });
  window.addEventListener("storage", (event) => {
    if (event.key === config.storageKey || event.key === null) {
      restore();
      apply();
    }
  });
  window.addEventListener("restaurant-theme-select", (event) => {
    const selected = (event as CustomEvent<ThemeChoice>).detail;
    if (!choices.includes(selected)) return;
    choice = selected;
    try {
      localStorage.setItem(config.storageKey, choice);
    } catch {
      // The current tab can still switch themes.
    }
    apply();
  });
  window.addEventListener("restaurant-theme-route", apply);
}

export function ThemeScript() {
  return (
    <script dangerouslySetInnerHTML={{
      __html: `(${prepareTheme.toString()})(${JSON.stringify(themeConfig)},${JSON.stringify(themeChoices)})`,
    }} />
  );
}
