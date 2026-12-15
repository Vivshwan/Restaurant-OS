import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import { ThemeScript } from "@/components/shared/theme-script";
import { Toaster } from "@/components/ui/sonner";
import { motion } from "@/config/theme";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  weight: "500",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "Restaurant-OS", template: "%s | Restaurant-OS" },
  description: "Manage restaurant menus, orders, tables, inventory, and sales with Restaurant-OS.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-motion={motion.enabled ? undefined : "off"} suppressHydrationWarning className={`${instrumentSans.variable} ${newsreader.variable}`}>
      <head><ThemeScript /></head>
      <body className="min-h-screen antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
