import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter, Space_Grotesk, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
const notoDevanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "600", "700"], variable: "--font-devanagari" });

export const metadata: Metadata = {
  title: "PuneMove · Pune Urban Mobility OS",
  description:
    "Real-time multi-modal route planning, live disruptions, crowd insights, last-mile, safety, accessibility and community reporting for Pune — in sync with Pune Metro (Maha-Metro).",
  keywords: ["Pune Metro", "Maha Metro", "PMPML", "urban mobility", "route planner", "Pune traffic"],
};

export const viewport: Viewport = {
  themeColor: "#070a12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} ${notoDevanagari.variable}`} suppressHydrationWarning>
      <body className="antialiased">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
