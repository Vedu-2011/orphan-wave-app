import { existsSync, readdirSync } from "node:fs";
import type { MetadataRoute } from "next";
import { SITE } from "./about";

export const dynamic = "force-static";
/** Every page in this folder, so the list is right when a page comes or goes. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", ...readdirSync("src/app").filter((d) => existsSync(`src/app/${d}/page.tsx`)).sort().map((d) => `/${d}`)].map((path) => ({ url: SITE + path }));
}
