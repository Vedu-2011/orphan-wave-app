// How long the sea is still between letting go and the wave leaving. node scripts/gap.mjs [url] [taps]
import { chromium } from "@playwright/test";
const [base = "http://localhost:3166", n = "6"] = process.argv.slice(2), b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] }), p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto(base); await p.waitForSelector('.stage[data-phase="ready"][data-live="true"]'); await p.waitForTimeout(2500);
for (let i = 0; i < +n; i++) {
  const r = await p.evaluate(() => new Promise((ok) => { const s = document.querySelector(".stage"), t0 = performance.now(), k = [...document.querySelectorAll(".act button")].find((x) => x.textContent === "Pick a spot for me"); k.click(); const f = () => (s.dataset.phase === "out" ? ok(performance.now() - t0) : requestAnimationFrame(f)); f(); }));
  console.log("wave leaves after", Math.round(r), "ms"); await p.waitForSelector('.stage[data-phase="done"]'); await p.getByRole("button", { name: "Hide another" }).click(); await p.waitForTimeout(400);
}
await b.close();
