// A silent clip of the main moment, tap to pin, at 1440. The page's clock is stepped one picture at a time, so a busy computer cannot make it stutter.
// Run: node scripts/moment.mjs <out.mp4> [url]
import { chromium } from "@playwright/test"; import { spawn } from "node:child_process";
const [out, url = "http://localhost:3161/"] = process.argv.slice(2), FPS = 60;
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await p.clock.install(); await p.goto(url);
const run = async (ms) => { await p.clock.runFor(ms); await new Promise((r) => setTimeout(r, 25)); };
for (let i = 0; i < 400 && !(await p.locator('.stage[data-live="true"]').count()); i++) await run(20);
await p.clock.pauseAt(Date.now() + 3000); for (let i = 0; i < 40; i++) await run(20);
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-an", "-vf", "scale=1920:1200:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
let at = 0, n = 0, end = 0;
// What the page moves with CSS runs on the real clock, so it is held and moved along by hand.
const hold = (ms) => p.evaluate((ms) => document.getAnimations().forEach((a) => { if (a.playState === "finished") return; if (!a.held) { a.pause(); a.held = true; a.currentTime = 0; } else a.currentTime = Number(a.currentTime) + ms; const e = a.effect?.getComputedTiming().endTime; if (typeof e === "number" && Number(a.currentTime) >= e) a.finish(); }), ms);
const shot = async () => { const pic = await p.screenshot({ type: "jpeg", quality: 95 }); if (!ff.stdin.write(pic)) await new Promise((r) => ff.stdin.once("drain", r)); n++; };
while (!end || n < end) {
  if (n === Math.round(.8 * FPS)) await p.locator(".act button").first().click();
  const next = Math.round((n + 1) * 1000 / FPS); await p.clock.runFor(next - at); await hold(next - at); at = next; await shot();
  if (!end) { const ph = await p.evaluate(() => document.querySelector(".stage").dataset.phase); if (ph === "done") end = n + Math.round(3.8 * FPS); else if (n > 20 * FPS) throw new Error("never finished"); }
}
ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await b.close(); console.log(out, n, "pictures,", (n / FPS).toFixed(1), "s");
