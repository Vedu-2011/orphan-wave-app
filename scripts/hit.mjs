// Photographs a gauge as the wave reaches it. node scripts/hit.mjs <out.png> [url] [flat]
import { chromium } from "playwright";
const [out, url = "http://localhost:3166", flat] = process.argv.slice(2), b = await chromium.launch({ args: flat ? ["--mute-audio", "--disable-gpu", "--disable-3d-apis"] : ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(url + "/?wave=2398"); await p.waitForSelector('.stage[data-phase="done"]', { timeout: 60000 }); await p.waitForTimeout(2500); await p.getByRole("slider").focus();
for (let i = 0; i < 60 && !(await p.evaluate(() => window.orphan.hits.some((x) => x > .5))); i++) { await p.keyboard.press("ArrowRight"); await p.waitForTimeout(120); }
const o = await p.locator(".slot img").boundingBox(); await p.screenshot({ path: out, clip: { x: o.x, y: o.y + o.height * .25, width: o.width * .6, height: o.height * .85 } }); console.log(out, await p.evaluate(() => (document.querySelector("canvas[role=img]").getContext("2d") ? "flat" : "clay"))); await b.close();
