// Photographs the wave while it runs: one picture every so often from the tap on. node scripts/mid.mjs <out prefix> <w> <h> <lat> <lon> [base] [how many]
import { chromium } from "@playwright/test"; import { writeFileSync } from "node:fs";
const [out, w, h, lat, lon, base = "http://localhost:3164", n = "8"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 }); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(base); await p.waitForSelector('.stage[data-live="true"]', { timeout: 30000 }); await p.waitForTimeout(2500);
await p.evaluate(([a, o]) => { window.orphan.lat = a; window.orphan.lon = o; }, [+lat, +lon]); await p.waitForTimeout(500);
const i = await p.locator(".slot img").boundingBox(), clip = { x: i.x, y: i.y, width: i.width, height: i.height, scale: 2 }, cdp = await p.context().newCDPSession(p);
await p.mouse.click(i.x + i.width / 2, i.y + i.height / 2); const t0 = Date.now(), all = [];
for (let k = 0; k < +n; k++) { const s = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90, clip }); all.push([Date.now() - t0, await p.locator(".stage").getAttribute("data-phase"), s.data]); await p.waitForTimeout(180); }
all.forEach(([t, f, d], k) => { writeFileSync(`${out}-${k}.jpg`, Buffer.from(d, "base64")); console.log(k, t, f); }); await b.close();
