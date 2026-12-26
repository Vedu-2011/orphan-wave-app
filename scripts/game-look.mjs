// Plays a few rounds at one window size, keeps a picture of the guess and of the answer. node scripts/game-look.mjs <out folder> <width> <height> [url] [rounds]
import { chromium } from "@playwright/test";
const [out, w, h, base = "http://localhost:3166", n = "3"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] }), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: +w < 900, isMobile: +w < 900, reducedMotion: "reduce" });
await p.goto(base); await p.waitForSelector('.stage[data-phase="ready"][data-live="true"]'); await p.locator(".versus button").click();
for (let i = 0; i < +n; i++) {
  await p.waitForSelector('.stage[data-phase="guess"]'); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${w}-guess-${i}.png` });
  const at = await p.evaluate(() => { const o = window.orphan, g = o.clay.beads; o.lat = g[0].lat * .9; o.lon = g[0].lon - 8; const r = document.querySelector(".slot img").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, scroll: scrollY, ball: r.width / 1.1 }; });
  await p.waitForTimeout(100); await p.mouse.click(at.x, at.y + 6 * (i + 1)); console.log(at); await p.waitForTimeout(1500);
  console.log(i, await p.locator(".stage").getAttribute("data-phase"), await p.locator(".note").allTextContents(), (await p.locator(".say").innerText()).replace(/\n+/g, " / ")); await p.screenshot({ path: `${out}/${w}-duel-${i}.png` });
  if (await p.locator(".stage").getAttribute("data-phase") === "done") await p.getByRole("button", { name: "Next wave" }).click();
}
await b.close();
