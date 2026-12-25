// Records twelve silent seconds of the real page: first screen, a tap, the answer, then the scroll. node scripts/clip.mjs <laptop|phone> <out.mp4> [base url]
import { chromium } from "@playwright/test"; import { mkdtempSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { join } from "node:path";
const [size, out, base = "http://localhost:3161"] = process.argv.slice(2), phone = size === "phone", W = phone ? 390 : 1440, H = phone ? 844 : 900, dir = mkdtempSync(join(tmpdir(), "clip-"));
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
await page.goto(base); await page.waitForSelector('.stage[data-live="true"]'); await page.waitForTimeout(2600);
const cdp = await page.context().newCDPSession(page), frames = [];
cdp.on("Page.screencastFrame", (f) => { frames.push([f.metadata.timestamp, Buffer.from(f.data, "base64")]); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92 }); const t0 = Date.now(), until = (ms) => page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
const x = phone ? 175 : 1090, y = phone ? 455 : 430;
if (!phone) { await page.mouse.move(x - 160, y + 120, { steps: 2 }); await page.mouse.move(x, y, { steps: 24 }); }
await until(1000); if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
await page.waitForFunction(() => document.querySelector(".stage").dataset.phase === "done"); console.log("tap to answer", ((Date.now() - t0 - 1000) / 1000).toFixed(2), "s", await page.locator("h1").innerText());
await until(8600); if (!phone) for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, 55); await page.waitForTimeout(80); } else await page.evaluate(() => new Promise((ok) => { const s = performance.now(), f = (n) => { const k = Math.min(1, (n - s) / 2700); scrollTo(0, 1250 * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); if (k < 1) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); }));
await until(12000); await cdp.send("Page.stopScreencast"); const end = frames[0][0] + 12; await b.close();
let list = ""; frames.forEach(([t, d], i) => { const f = join(dir, `${i}.jpg`); writeFileSync(f, d); list += `file '${f}'\nduration ${Math.max(.001, (frames[i + 1]?.[0] ?? end) - t).toFixed(4)}\n`; });
writeFileSync(join(dir, "l.txt"), list + `file '${join(dir, `${frames.length - 1}.jpg`)}'\n`);
execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", join(dir, "l.txt"), "-t", "12", "-r", "60", "-an", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=60,tpad=stop_mode=clone:stop_duration=2,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", out]);
console.log(size, frames.length, "frames");
