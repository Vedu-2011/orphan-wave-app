// Taps many seas, then breaks a clock, and photographs only the runs that end in "Can't tell". node scripts/cant.mjs <laptop|phone> [base]
import { chromium } from "@playwright/test"; import { mkdirSync } from "node:fs";
const [size = "phone", base = "http://localhost:3161"] = process.argv.slice(2), out = "scratch-look/cant", phone = size === "phone"; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const SPOTS = { med: [35, 18], northsea: [56, 3], south: [-45, -110], atlantic: [-20, -20], java: [-5, 112], indian: [-25, 80] };
const page = await browser.newPage(phone ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
const shot = async (name) => { const h = (await page.locator("h1").innerText()).replace(/\n/g, " "), lens = await page.evaluate(() => { const l = document.querySelector(".lens"); return l.style.visibility + l.style.width; }); console.log(size, name, "|", h, "|", lens); if (/tell/.test(h)) await page.screenshot({ path: `${out}/${size}-${name}.png` }); };
const done = async () => { await page.waitForSelector('.stage[data-phase="done"]', { timeout: 20000 }); await page.waitForTimeout(1600); };
for (const [name, at] of Object.entries(SPOTS)) {
  await page.goto(base); await page.waitForSelector('.stage[data-live="true"]'); await page.waitForTimeout(1500);
  await page.evaluate(([lat, lon]) => { window.orphan.lat = lat; window.orphan.lon = lon; }, at); const v = page.viewportSize(); await page.setViewportSize({ ...v, height: v.height - 1 }); await page.waitForTimeout(300); await page.setViewportSize(v);
  const b = await page.locator(".slot img").boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
  await done(); await shot(name);
  const br = page.getByRole("button", { name: /break|wrong/i }).first(); if (await br.count()) { await br.click(); await page.waitForTimeout(400); await done(); await shot(name + "-broken"); }
}
await browser.close();
