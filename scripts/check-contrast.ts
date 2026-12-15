import { readFileSync } from "node:fs";
import { themeConfig } from "../src/config/theme";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function readTokens(selector: string) {
  const block = css.split(`${selector} {`)[1]?.split("}")[0];
  if (!block) throw new Error(`Missing CSS block for ${selector}`);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)]
    .map(([, name, value]) => [name, value.trim()]));
}

const dark = { ...readTokens(":root.dark"), ...readTokens(":root") };
const palettes = { dark, light: { ...dark, ...readTokens(":root.light") } };

function resolve(tokens: Record<string, string>, name: string, seen = new Set<string>()): string {
  if (seen.has(name)) throw new Error(`Circular color token: ${name}`);
  seen.add(name);
  const value = tokens[name];
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const alias = /^var\(--([\w-]+)\)$/.exec(value);
  if (alias) return resolve(tokens, alias[1], seen);
  throw new Error(`Expected an opaque RGB color for --${name}, got ${value}`);
}

function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(tokens: Record<string, string>, foreground: string, background: string) {
  const a = luminance(resolve(tokens, foreground));
  const b = luminance(resolve(tokens, background));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const surfaces = ["background", "surface", "surface-raised"];
const textPairs = [
  ...["foreground", "muted-foreground", "accent-text", "danger"]
    .flatMap((foreground) => surfaces.map((background) => [foreground, background])),
  ["primary-foreground", "primary"],
  ["primary-foreground", "primary-hover"],
  ["destructive-foreground", "danger"],
  ["accent-text", "warning-subtle"],
  ["accent-text", "info-subtle"],
  ["success", "success-subtle"],
  ["warning", "warning-subtle"],
  ["danger", "danger-subtle"],
  ["info", "info-subtle"],
  ["veg", "success-subtle"],
  ["non-veg", "danger-subtle"],
  ["print-ink", "paper"],
  ["surface", "accent-text"],
  ["admin-active", "warning-subtle"],
  ...["info-subtle", "warning-subtle", "success-subtle", "danger-subtle"]
    .flatMap((background) => [["foreground", background], ["muted-foreground", background]]),
  ...["info", "warning", "success"].flatMap((foreground) => surfaces.map((background) => [foreground, background])),
];
const uiPairs = [
  ...["ring", "border", "input"].flatMap((foreground) => surfaces.map((background) => [foreground, background])),
  ...[1, 2, 3, 4, 5].map((index) => [`chart-${index}`, "surface"]),
  ...[1, 2, 3, 4, 5].map((index) => [`chart-${index}`, "background"]),
  ...surfaces.map((background) => ["chart-guide", background]),
  ["admin-active", "surface"],
  ["chart-1", "warning-subtle"],
  ["chart-1", "surface-raised"],
];

for (const [theme, tokens] of Object.entries(palettes)) {
  const meta = themeConfig.themeColors[theme as keyof typeof palettes];
  if (resolve(tokens, "background") !== meta || resolve(tokens, "paper") !== themeConfig.themeColors.paper) {
    throw new Error(`Theme-color metadata differs from the ${theme} CSS palette`);
  }
}
console.log("| Foreground / background | Minimum | Light | Dark |");
console.log("| --- | ---: | ---: | ---: |");
for (const [pairs, minimum] of [[textPairs, 4.5], [uiPairs, 3]] as const) {
  for (const [foreground, background] of pairs) {
    const ratios = [palettes.light, palettes.dark].map((tokens) => contrast(tokens, foreground, background));
    const cells = ratios.map((ratio) => {
      const passes = ratio >= minimum;
      if (!passes) process.exitCode = 1;
      return `${ratio.toFixed(2)}${passes ? "" : " FAIL"}`;
    });
    console.log(`| ${foreground} / ${background} | ${minimum.toFixed(1)} | ${cells.join(" | ")} |`);
  }
}
