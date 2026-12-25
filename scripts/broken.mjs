// Hides a wave at a fixed tap, then breaks one clock. node scripts/broken.mjs <out dir> <laptop|phone|short|tiny>
import { chromium } from "@playwright/test";
const [out, size] = process.argv.slice(2), V = { laptop: [1440, 900], phone: [375, 812], short: [375, 667], tiny: [320, 568] }[size];
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: V[0], height: V[1] }, deviceScaleFactor: size === "laptop" ? 1 : 2, hasTouch: size !== "laptop", isMobile: size !== "laptop" });
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto("http://localhost:3161"); await p.waitForSelector('.stage[data-live="true"]'); await p.waitForTimeout(2200);
await p.screenshot({ path: `${out}/${size}-first.png` });
const c = await p.locator(".stage canvas").boundingBox(), i = await p.locator(".slot img").boundingBox(); await p.mouse.click(i.x + i.width * .45, i.y + i.height * .5);
const done = () => p.waitForSelector('.stage[data-phase="done"]', { timeout: 20000 }); await done(); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/${size}-hid.png` });
await p.getByRole("button", { name: "Break one clock" }).click(); await p.waitForSelector('.stage:not([data-phase="done"])'); await done(); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/${size}-broken.png` });
console.log(size, "canvas", c.width, "sideways", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await b.close();
