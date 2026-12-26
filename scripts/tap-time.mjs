// How long a tap takes to answer, split by part, for two builds in turn. node scripts/tap-time.mjs <url A> <url B> [rounds]
import { chromium } from "playwright";
const [a, b, n = 4] = process.argv.slice(2), sums = { [a]: [], [b]: [] };
const one = async (url) => {
  const w = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] }), p = await w.newPage({ viewport: { width: 1440, height: 900 } }); await p.goto(url);
  await p.waitForSelector('.stage[data-phase="ready"][data-live="true"]', { timeout: 60000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => { const s = document.querySelector(".stage"); window.marks = []; new MutationObserver(() => window.marks.push([s.dataset.phase, performance.now()])).observe(s, { attributes: true, attributeFilter: ["data-phase"] }); addEventListener("pointerup", () => { window.t0 = performance.now(); }, true); });
  const o = await p.locator(".slot img").boundingBox(); await p.mouse.click(o.x + o.width * .6, o.y + o.height / 2);
  await p.waitForSelector('.stage[data-phase="done"]', { timeout: 60000 }); const r = await p.evaluate(() => { let was = window.t0; return Object.fromEntries(window.marks.map(([k, t]) => { const d = (t - was) / 1000; was = t; return [k, d]; })); }); await w.close(); return r;
};
for (let i = 0; i < n; i++) for (const u of i % 2 ? [b, a] : [a, b]) sums[u].push(await one(u));
for (const u of [a, b]) console.log(u, "until out, back, done:", ["out", "back", "done"].map((k) => sums[u].map((r) => r[k].toFixed(1)).join(" ")).join("  |  "), " all:", sums[u].map((r) => Object.values(r).reduce((x, y) => x + y).toFixed(1)).join(" "));
