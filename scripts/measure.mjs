// Page weight, load time and how soon the red button works, on a fresh browser each time. node scripts/measure.mjs <base url> [runs] [picture dir]
import { chromium } from "@playwright/test"; import { mkdirSync } from "node:fs";
const [base, runs = "3", out] = process.argv.slice(2), mid = (a) => a.sort((x, y) => x - y)[a.length >> 1]; if (out) mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
for (const [size, o] of [["375x812", { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }], ["1440x900", { viewport: { width: 1440, height: 900 } }]])
  for (const path of ["/", "/waves", "/misses", "/how", "/own"]) {
    const kb = [], load = [], ready = [], js = []; let whole = 0;
    for (let i = 0; i < +runs; i++) {
      const ctx = await browser.newContext(o), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page); let sum = 0, code = 0; const kind = new Map();
      await cdp.send("Network.enable"); cdp.on("Network.responseReceived", (e) => kind.set(e.requestId, e.response.url)); cdp.on("Network.loadingFinished", (e) => { sum += e.encodedDataLength; if (/\.js(\?|$)/.test(kind.get(e.requestId) ?? "")) code += e.encodedDataLength; });
      // The button works once React has taken it over.
      await page.addInitScript(() => { const look = () => { const b = document.querySelector("button.main"); if (b && Object.keys(b).some((k) => k.startsWith("__reactProps"))) window.readyAt = performance.now(); else requestAnimationFrame(look); }; requestAnimationFrame(look); });
      await page.goto(base + path, { waitUntil: "load" }); load.push(await page.evaluate(() => performance.getEntriesByType("navigation")[0].loadEventStart));
      await page.waitForTimeout(3500); kb.push(sum / 1024); js.push(code / 1024); ready.push(await page.evaluate(() => window.readyAt ?? -1));
      if (i === 0) { if (out) await page.screenshot({ path: `${out}/${size}-${path.slice(1) || "home"}.png` });
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } }); await page.waitForTimeout(1500); whole = sum / 1024;
        if (out) { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(600); await page.screenshot({ path: `${out}/${size}-${path.slice(1) || "home"}-whole.jpg`, type: "jpeg", quality: 75, fullPage: true, scale: "css" }); } }
      await ctx.close();
    }
    console.log(size, path.padEnd(8), `first ${mid(kb).toFixed(0)} KB (code ${mid(js).toFixed(0)}) · after scrolling ${whole.toFixed(0)} KB · load ${mid(load).toFixed(0)} ms · button ${mid(ready).toFixed(0)} ms`);
  }
await browser.close();
