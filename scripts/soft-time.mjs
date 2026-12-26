// Where the time goes on a computer with no graphics chip, from the tap to the answer. node scripts/soft-time.mjs <url> [url] [rounds]
import { chromium } from "@playwright/test";
const urls = process.argv.slice(2).filter((x) => x.startsWith("http")), n = +(process.argv.slice(2).find((x) => /^\d+$/.test(x)) ?? 3);
for (let i = 0; i < n; i++) for (const u of urls) {
  const b = await chromium.launch({ args: ["--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(u); await p.waitForSelector('.stage[data-phase="ready"][data-live="true"]'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.querySelector(".stage"), l = (window.log = []); let t0 = 0, f = 0, worst = 0, was = 0; const add = (x) => { l.push(`${x} ${Math.round(performance.now() - t0)}ms (${f} frames, longest ${Math.round(worst)})`); f = 0; worst = 0; }; addEventListener("pointerdown", () => { t0 = was = performance.now(); f = 0; worst = 0; }, true); addEventListener("pointerup", () => add("up"), true); new MutationObserver(() => add(s.dataset.phase)).observe(s, { attributes: true, attributeFilter: ["data-phase"] }); const go = () => { f++; worst = Math.max(worst, performance.now() - was); was = performance.now(); requestAnimationFrame(go); }; go(); });
  const q = await p.locator(".slot img").boundingBox(); await p.mouse.click(q.x + q.width * .55, q.y + q.height * .5); await p.waitForSelector('.stage[data-phase="done"]', { timeout: 60000 }); console.log(u.slice(-4), (await p.evaluate(() => window.log)).join(" | ")); await b.close();
}
