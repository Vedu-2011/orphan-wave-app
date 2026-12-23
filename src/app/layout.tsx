import type { Metadata, Viewport } from "next";
import "@fontsource-variable/funnel-display";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/instrument-sans/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orphan Wave",
  description: "Give it the times a past tsunami reached each tide gauge. It works out where in the ocean the wave began.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0d4a5c" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
