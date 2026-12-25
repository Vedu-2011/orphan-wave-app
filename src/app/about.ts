import type { Metadata } from "next";

export const SITE = "https://orphan-wave.vercel.app";
/** What a page tells search engines and link previews: its one full address, its title and what it is about. */
export const about = (path: string, title: string, description: string): Metadata => ({
  title: `${title} | Orphan Wave`, description, alternates: { canonical: path },
  openGraph: { title, description, url: path, siteName: "Orphan Wave", type: "website", images: [{ url: "/opengraph-image.jpg", width: 1200, height: 630 }] },
});
