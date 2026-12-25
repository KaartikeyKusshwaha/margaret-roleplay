import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Atkinson_Hyperlegible, Young_Serif } from "next/font/google";
import "./globals.css";

// Atkinson Hyperlegible was drawn for readers with low vision, which suits a care setting.
const body = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body" });
const display = Young_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display" });

export const metadata: Metadata = { title: "Talking with Margaret", description: "Voice practice for aged-care students", robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${body.variable} ${display.variable}`}><body>{children}</body></html>;
}
