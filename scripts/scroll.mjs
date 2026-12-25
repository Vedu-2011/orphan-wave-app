// Scrolls the built home page like a person and photographs it. node scripts/scroll.mjs <out dir> <laptop|phone> [path] [base url]
import { chromium } from "@playwright/test"; import { mkdirSync } from "node:fs";
const [out, size, path = "/", base = "http://localhost:3161"] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const phone = size === "phone", H = phone ? 812 : 900;
const page = await browser.newPage(phone ? { viewport: { width: 375, height: H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: H } });
page.on("pageerror", (e) => console.log("ERR", e.message)); page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
await page.goto(base + path); await page.waitForTimeout(1500); let n = 0;
for (;;) {
  await page.screenshot({ path: `${out}/scroll-${size}-${String(n++).padStart(2, "0")}.png` });
  const more = await page.evaluate((h) => { const y = scrollY; return y + innerHeight < document.documentElement.scrollHeight - 4 ? (scrollTo({ top: y + h * .85, behavior: "instant" }), true) : false; }, H);
  if (!more || n > 40) break; await page.waitForTimeout(phone ? 500 : 700);
}
console.log(size, "screens", n, "sideways", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await browser.close();
