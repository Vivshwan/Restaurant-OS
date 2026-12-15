import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const allowlist = new Set([
  "src/app/globals.css", // CSS palette and paper tokens
  "src/config/theme.ts", // Browser chrome colors used before CSS loads
  "src/config/brand.ts", // Razorpay requires a literal brand accent
  "src/components/receipt/receipt-pdf.tsx", // PDF renderer has no CSS variables
  "public/images/brand/logo.svg", // Brand artwork keeps its supplied colors
]);
const sourceFile = /\.(?:[cm]?[jt]sx?|css|svg)$/i;
const literal = /(?<![\w#])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})(?![a-z\d%])|\b(?:rgba?|hsla?|oklch|oklab|lch|lab|hwb)\(/gi;
const rawPalette = /(?<![\w-])(?:bg|text|border(?:-[tblrxyse])?|ring(?:-offset)?|outline|decoration|fill|stroke|from|via|to|shadow|inset-shadow|divide|placeholder|accent|caret)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950))(?![\w-])/g;
const named = /\b(?:color|background(?:-color)?|borderColor|fill|stroke|stopColor)\s*[:=]\s*["']?(?:black|white)\b/gi;

async function* files(directory) {
  for (const entry of await readdir(new URL(directory, root), { withFileTypes: true })) {
    const path = directory + entry.name;
    if (entry.isDirectory()) yield* files(path + "/");
    else if (sourceFile.test(path) && !allowlist.has(path)) yield path;
  }
}

let violations = 0;
for (const directory of ["src/app/", "src/components/", "src/config/", "public/"]) {
  for await (const path of files(directory)) {
    const source = await readFile(fileURLToPath(new URL(path, root)), "utf8");
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      for (const pattern of [literal, rawPalette, named]) {
        for (const match of line.matchAll(pattern)) {
          console.error(`${path}:${index + 1} Use a semantic color token (${match[0]}).`);
          violations++;
        }
      }
    }
  }
}

if (violations) process.exitCode = 1;
else console.log("Component colors use semantic tokens.");
