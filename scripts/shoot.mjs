// Looks at the built site like a person would. node scripts/shoot.mjs <out dir> <laptop|phone> <any|real|tap> <ms,ms,...> [base url]
import { chromium } from "@playwright/test"; import { mkdirSync } from "node:fs";
const [out, size, what, times, base = "http://localhost:3161"] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const page = await browser.newPage(size === "phone" ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("ERR", e.message)); page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
await page.goto(base); await page.waitForSelector('.stage[data-live="true"]', { timeout: 20000 }); await page.waitForTimeout(2200);
if (what !== "none") {
  if (what === "tap") { const b = await page.locator(".stage canvas").boundingBox(); if (size === "phone") await page.touchscreen.tap(b.width * .45, b.height * .52); else await page.mouse.click(b.width * .7, b.height * .5); }
  else await page.getByRole("button", { name: what === "real" ? /Bismarck/ : /Pick a spot/ }).first().click();
}
const t0 = Date.now();
for (const t of times.split(",").map(Number)) { const w = t - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); const at = Date.now() - t0; await page.screenshot({ path: `${out}/${size}-${what}-${String(t).padStart(5, "0")}.png` }); console.log(size, what, "wanted", t, "got", at, await page.locator(".stage").getAttribute("data-phase"), await page.locator("h1").innerText().then((x) => x.replace(/\n/g, " "))); }
await browser.close();
