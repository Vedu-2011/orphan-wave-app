// Frames a second in the game: the gauges lighting up, and the replay slider pulled to and fro. node scripts/game-pace.mjs <laptop|phone> [url] [times slower]
import { chromium } from "@playwright/test";
const [size, base = "http://localhost:3166", slower = "4"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage(size === "phone" ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: +slower });
await p.goto(base); await p.waitForSelector('.stage[data-phase="ready"][data-live="true"]'); await p.waitForTimeout(3000); await p.locator(".versus button").click(); await p.waitForSelector('.stage[data-phase="guess"]');
for (const what of ["gauges lighting", "slider pulled"]) {
  const g = await p.evaluate((what) => new Promise((ok) => { const s = document.querySelector(".stage input[type=range]"), set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set, gaps = [], t0 = performance.now(); let last = t0;
    const tick = (t) => { gaps.push(t - last); last = t; if (what === "slider pulled") { set.call(s, String(Math.round(500 + 480 * Math.sin((t - t0) / 400)))); s.dispatchEvent(new Event("input", { bubbles: true })); } if (t - t0 > 5000) return ok(gaps.slice(1).sort((a, b) => a - b)); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), what);
  console.log(size, what, "fps", (1000 * g.length / g.reduce((a, b) => a + b, 0)).toFixed(0), "· 95%", g[Math.floor(g.length * .95)].toFixed(1), "ms · worst", g.at(-1).toFixed(0), "ms");
}
await b.close();
