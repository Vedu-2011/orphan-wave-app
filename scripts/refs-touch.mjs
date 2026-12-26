// Presses, drags and lets go on three well-made pages, and photographs the first two seconds. node scripts/refs-touch.mjs <out dir>
import { chromium } from "@playwright/test";
const out = process.argv[2], b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
for (const [name, url, sel] of [["ciechanowski", "https://ciechanow.ski/gps/", "canvas"], ["fluid", "https://paveldogreat.github.io/WebGL-Fluid-Simulation/", "canvas"], ["globe", "https://earth.google.com/web/", "canvas"], ["globe2", "https://globe.gl/example/world-population/", "canvas"]]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await p.goto(url, { waitUntil: "load", timeout: 45000 }); await p.waitForTimeout(5000);
    const c = p.locator(sel).first(); await c.scrollIntoViewIfNeeded(); await p.waitForTimeout(800); const q = await c.boundingBox(), x = q.x + q.width * .5, y = q.y + q.height * .5;
    const shot = (n) => p.screenshot({ path: `${out}/${name}-${n}.jpg`, type: "jpeg", quality: 60 });
    await shot("0-before"); await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(150); await shot("1-press");
    for (let i = 1; i <= 8; i++) { await p.mouse.move(x + i * 18, y + i * 3); await p.waitForTimeout(16); } await shot("2-drag"); await p.mouse.up(); await shot("3-letgo"); await p.waitForTimeout(1200); await shot("4-after"); console.log(name, "ok", Math.round(q.width), Math.round(q.height));
  } catch (e) { console.log(name, "failed", e.message.split("\n")[0]); } await p.close();
}
await b.close();
