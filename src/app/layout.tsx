import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDMO 360 - Campaign Studio",
  description: "Human-approved, AI-assisted university campaign planning for Connected University."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
