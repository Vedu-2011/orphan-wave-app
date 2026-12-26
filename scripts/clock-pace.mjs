// Pulls one gauge's clock to and fro for four seconds and says how even the frames are and how often the answer changes. node scripts/clock-pace.mjs <laptop|phone> [url] [times slower] [clock|time]
import { chromium } from "@playwright/test";
const [size, base = "http://localhost:3166", slower = "1", what = "clock"] = process.argv.slice(2), phone = size === "phone";
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage(phone ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
if (+slower > 1) await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: +slower });
await p.goto(`${base}/?wave=5413`); await p.waitForSelector('.stage[data-phase="done"]', { timeout: 60000 }); await p.waitForTimeout(3000);
if (what === "clock") { await p.getByRole("button", { name: "Move one gauge" }).click(); await p.waitForTimeout(800); }
const r = await p.evaluate((what) => new Promise((ok) => {
  const el = document.querySelector(".time input"), lo = +el.min, hi = +el.max, set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set, gaps = []; let changes = 0, was = "";
  const t0 = performance.now(); let last = t0;
  const tick = (t) => { gaps.push(t - last); last = t; const s = document.querySelector(what === "clock" ? ".answer" : ".time output").textContent; if (s !== was) { changes++; was = s; }
    const k = (t - t0) / 4000; if (k > 1) return ok({ gaps, changes }); set.call(el, String(lo + (hi - lo) * (.5 + .5 * Math.sin(k * 12)))); el.dispatchEvent(new Event("input", { bubbles: true })); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}), what);
const g = r.gaps.slice(1).sort((a, b) => a - b); console.log(size, what, slower + "x", "fps", (1000 * g.length / g.reduce((a, b) => a + b, 0)).toFixed(0), "· 95%", g[Math.floor(g.length * .95)].toFixed(1), "ms · worst", g.at(-1).toFixed(0), "ms · changes", r.changes, "in 4 s"); await b.close();
