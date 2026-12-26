// Photographs a press and the splash, close up. node scripts/hand.mjs <out dir> [url] [laptop|phone]
import { chromium } from "@playwright/test";
const [out, base = "http://localhost:3166", size = "laptop"] = process.argv.slice(2), phone = size === "phone";
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: phone ? { width: 375, height: 667 } : { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.goto(base); await p.waitForSelector('.stage[data-live="true"]'); await p.waitForTimeout(1500);
const q = await p.locator(".slot img").boundingBox(), x = q.x + q.width * .56, y = q.y + q.height * .56, clip = { x: x - 130, y: y - 100, width: 260, height: 200 };
const shot = (n) => p.screenshot({ path: `${out}/${size}-${n}.png`, clip });
await shot("0-rest"); await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(400); await shot("1-press");
await p.mouse.up(); for (const n of ["2", "3", "4", "5"]) await shot(`${n}-splash`);
await b.close();
