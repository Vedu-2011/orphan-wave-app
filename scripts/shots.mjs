// Pictures of the first screen, a run and every page at 375x812 and 1440x900: node scripts/shots.mjs <base> <dir>
import { chromium } from "@playwright/test"; import { mkdirSync } from "node:fs";
const [base, dir] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
for (const [name, width, height] of [["phone", 375, 812], ["laptop", 1440, 900]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1 });
  const shot = (what, fullPage = false) => page.screenshot({ path: `${dir}/${name}-${what}.jpg`, type: "jpeg", quality: 82, fullPage });
  await page.goto(base); await page.waitForSelector('.stage[data-live="true"]'); await page.waitForTimeout(600); await shot("first");
  await page.locator("main button").first().click(); await page.waitForSelector(".answer", { timeout: 30_000 }); await page.waitForTimeout(1800); await shot("result");
  for (const path of ["", "waves", "misses", "how", "own"]) {
    await page.goto(`${base}/${path}`); await page.waitForTimeout(500);
    const end = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < end; y += height) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(60); }
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200); await shot(`${path || "home"}-whole`, true);
  }
  await page.close();
}
await browser.close();
