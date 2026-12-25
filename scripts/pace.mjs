// Measures the main moment on the built site: seconds from tap to answer, and how even the frames are. node scripts/pace.mjs <laptop|phone> [url] [times slower]
import { chromium } from "@playwright/test";
const [size, base = "http://localhost:3161", slower = "1"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const page = await browser.newPage(size === "phone" ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
if (+slower > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: +slower });
await page.goto(base); await page.getByRole("button", { name: "Pick a spot for me" }).waitFor(); await page.waitForSelector('.stage[data-live="true"]'); await page.waitForTimeout(3500);
for (const name of ["Pick a spot for me", "Pick a spot for me", "Try a real one"]) {
  const r = await page.evaluate((name) => new Promise((ok) => {
    const t0 = performance.now(), gaps = []; let last = t0; [...document.querySelectorAll(".act button")].find((b) => b.textContent.startsWith(name)).click();
    const tick = (t) => { gaps.push(t - last); last = t; const s = document.querySelector(".stage"); if (s.dataset.phase === "done") return ok({ s: (performance.now() - t0) / 1000, gaps, sharp: window.orphan.sharp }); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }), name);
  const g = r.gaps.slice(1).sort((a, b) => a - b); console.log(size, name, "answer after", r.s.toFixed(2), "s · frames", g.length, "· fps", (1000 * g.length / g.reduce((a, b) => a + b, 0)).toFixed(0), "· middle", g[g.length >> 1].toFixed(1), "ms · 95%", g[Math.floor(g.length * .95)].toFixed(1), "ms · worst", g.at(-1).toFixed(0), "ms · dots", r.sharp);
  await page.waitForTimeout(1500); await page.locator(".act .main").click(); await page.waitForTimeout(900);
}
await browser.close();
