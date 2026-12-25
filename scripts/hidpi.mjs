// Hides a wave at a place and photographs the answer at any window size. node scripts/hidpi.mjs <out.png> <w> <h> <dpr> <lat> <lon> [base] [break]
import { chromium } from "@playwright/test";
const [out, w, h, dpr, lat, lon, base = "http://localhost:3160", brk] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: +w < 900, isMobile: +w < 900, reducedMotion: "reduce" });
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(base); await p.waitForSelector('.stage[data-live="true"]', { timeout: 30000 }); await p.waitForSelector('.stage[data-phase="ready"]');
const done = async () => { await p.waitForSelector('.stage[data-phase="done"]', { timeout: 40000 }); await p.waitForTimeout(1200); };
if (lat !== "-") {
  await p.evaluate(([a, o]) => { window.orphan.lat = a; window.orphan.lon = o; }, [+lat, +lon]);
  await p.waitForTimeout(1500); await p.setViewportSize({ width: +w, height: +h - 1 }); await p.waitForTimeout(200); await p.setViewportSize({ width: +w, height: +h }); await p.waitForTimeout(200);
  const i = await p.locator(".slot img").boundingBox(); await p.mouse.click(i.x + i.width / 2, i.y + i.height / 2); await done();
  if (brk) { await p.getByRole("button", { name: "Break one clock" }).click(); await p.waitForSelector('.stage:not([data-phase="done"])').catch(() => {}); await done(); }
} else await p.waitForTimeout(1500);
console.log(out, (await p.locator(".say").innerText()).replace(/\n/g, " ").slice(0, 200)); await p.screenshot({ path: out }); await b.close();
