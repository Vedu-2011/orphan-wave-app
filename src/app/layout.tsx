import type { Metadata, Viewport } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import { WARNING } from "@/components/frame";

const LOOKS_BACK = "This looks back at old waves. It is not a live warning. I work backwards from the times a wave reached the tide gauges.";
export const metadata: Metadata = {
  title: "Orphan Wave: a look back at old tsunamis",
  metadataBase: new URL("https://orphan-wave.vercel.app"),
  openGraph: { title: "Hide a tsunami. I’ll find where it began.", description: LOOKS_BACK, siteName: "Orphan Wave", type: "website" }, twitter: { card: "summary_large_image" },
  description: LOOKS_BACK,
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffd3b3" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><aside className="warning" aria-label="Warning">{WARNING}</aside>{children}</body></html>;
}
