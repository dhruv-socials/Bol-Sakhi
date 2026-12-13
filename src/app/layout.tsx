import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Anek_Devanagari, Anek_Latin, Anek_Tamil, Anek_Telugu } from "next/font/google";
import "./globals.css";

/*
 * One type family across all four scripts: Anek (Ek Type) ships matched Latin,
 * Devanagari, Tamil and Telugu cuts with the same weight and width axes, so
 * code-mixed text ("attendance 28 बच्चे") keeps one rhythm. Only Latin is
 * preloaded; Indic cuts load on demand through unicode-range.
 */
const anekLatin = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anek-latin",
  display: "swap",
});
const anekDeva = Anek_Devanagari({
  subsets: ["devanagari"],
  axes: ["wdth"],
  variable: "--font-anek-deva",
  display: "swap",
  preload: false,
});
const anekTamil = Anek_Tamil({
  subsets: ["tamil"],
  axes: ["wdth"],
  variable: "--font-anek-tamil",
  display: "swap",
  preload: false,
});
const anekTelugu = Anek_Telugu({
  subsets: ["telugu"],
  axes: ["wdth"],
  variable: "--font-anek-telugu",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Bol Sakhi",
  description: "Voice-first daily records, home visits and tasks for Anganwadi workers",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#2b3a9b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${anekLatin.variable} ${anekDeva.variable} ${anekTamil.variable} ${anekTelugu.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
