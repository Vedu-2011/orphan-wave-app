// Hides waves in the south Pacific until the answer is "Can't tell", then photographs it. node scripts/hunt.mjs <out.png> <w> <h> <dpr> <base>
import { chromium } from "@playwright/test";
const [out, w, h, dpr, base] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
await p.goto(base); await p.waitForSelector('.stage[data-live="true"]');
const spots = [[-45, -110], [-60, -95], [-62, -170], [-38, -95], [-50, -80], [-30, -120], [-64, -140], [-55, 170]]; let n = 0;
for (let i = 0; i < 24; i++) {
  const [a, o] = spots[i % spots.length];
  await p.evaluate(([a, o]) => { window.orphan.lat = a; window.orphan.lon = o; }, [a, o]);
  await p.setViewportSize({ width: +w, height: +h - 1 }); await p.waitForTimeout(150); await p.setViewportSize({ width: +w, height: +h }); await p.waitForTimeout(150);
  const r = await p.locator(".slot img").boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  await p.waitForSelector('.stage:not([data-phase="done"])').catch(() => {}); await p.waitForSelector('.stage[data-phase="done"]', { timeout: 40000 });
  let t = await p.locator(".say").innerText();
  if (!/tell/.test(t)) { await p.getByRole("button", { name: "Break one clock" }).click(); await p.waitForTimeout(200); await p.waitForSelector('.stage[data-phase="done"]', { timeout: 40000 }); t = await p.locator(".say").innerText(); }
  console.log(a, o, t.replace(/\n/g, " ").slice(0, 150));
  if (/tell/.test(t)) { await p.waitForTimeout(1700); await p.screenshot({ path: out.replace(".png", `-${++n}.png`) }); if (n > 1) break; }
}
await b.close();
