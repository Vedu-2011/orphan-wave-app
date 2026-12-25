// Taps the hard places (shallow, closed in, straight after loading) and photographs the wave every half second. node scripts/taps.mjs <laptop|phone> [base]
import { chromium } from "@playwright/test"; import { mkdirSync } from "node:fs";
const [size = "laptop", base = "http://localhost:3161"] = process.argv.slice(2), out = "scratch-look/taps"; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const SPOTS = { early: null, northsea: [56, 3], java: [-5, 112], med: [35, 18], caribbean: [15, -72], bering: [58, -172] };
for (const [name, at] of Object.entries(SPOTS)) {
  const only = process.argv[4]; if (only && !only.split(",").includes(name)) continue;
  const page = await browser.newPage(size === "phone" ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (e) => console.log("ERR", e.message));
  await page.goto(base); await page.waitForSelector('.stage[data-live="true"]'); if (at) await page.waitForTimeout(2500);
  // Turn the globe so the place faces us, then tap its middle.
  if (at) { await page.evaluate(([lat, lon]) => { window.orphan.lat = lat; window.orphan.lon = lon; }, at); const v = page.viewportSize(); await page.setViewportSize({ ...v, height: v.height - 1 }); await page.waitForTimeout(300); }
  const b = await page.locator(".slot img").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  const t0 = Date.now(); if (size === "phone") await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  let seen = ""; for (let i = 0; i < 9; i++) { const w = i * 500 - (Date.now() - t0); if (w > 0) await page.waitForTimeout(w); seen += ` ${Date.now() - t0}:${await page.locator(".stage").getAttribute("data-phase")}:${await page.evaluate(() => (window.orphan.clay.waves[0]?.hours ?? 0).toFixed(1))}`; await page.screenshot({ path: `${out}/${size}-${name}-${i}.jpg`, type: "jpeg", quality: 80 }); }
  console.log(name, seen); await page.close();
}
await browser.close();
