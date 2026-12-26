// Records about twenty silent seconds of the real page with a hand on it, each thing once. Waits are cut out, nothing is sped up. The round pointer is added for the clip only.
// node scripts/touch-clip.mjs <laptop|phone> <out.mp4> [base url]
import { chromium } from "@playwright/test"; import { mkdtempSync, writeFileSync } from "node:fs"; import { execFileSync } from "node:child_process"; import { tmpdir } from "node:os"; import { join } from "node:path";
const [size, out, base = "http://localhost:3166"] = process.argv.slice(2), phone = size === "phone", W = phone ? 390 : 1440, H = phone ? 844 : 900, dir = mkdtempSync(join(tmpdir(), "clip-"));
const b = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1 });
await page.addInitScript(() => {
  let n = 3; Math.random = () => ((n = (n * 16807) % 2147483647) / 2147483647); // the same waves every time
  const quiet = () => new Proxy(function () {}, { get: (_, k) => (k === "state" ? "running" : k === "currentTime" ? 0 : k === "then" ? undefined : k === Symbol.toPrimitive ? () => 0 : quiet()), apply: () => quiet(), construct: () => quiet(), set: () => true }); window.AudioContext = quiet(); // never a sound
  addEventListener("DOMContentLoaded", () => { const d = document.createElement("i"); d.style.cssText = "position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:0 0 0 2px #2a1a14,0 3px 8px rgba(0,0,0,.4);z-index:999;pointer-events:none"; document.documentElement.append(d);
    let s = 1, x = 0, y = 0; const go = () => (d.style.transform = `translate(${x}px,${y}px) scale(${s})`); addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; go(); }, true); addEventListener("pointerdown", () => { s = .7; go(); }, true); addEventListener("pointerup", () => { s = 1; go(); }, true); });
});
await page.goto(base); await page.waitForSelector('.stage[data-phase="ready"][data-live="true"]'); await page.waitForTimeout(2500);
const cdp = await page.context().newCDPSession(page), frames = [], cuts = [];
cdp.on("Page.screencastFrame", (f) => { frames.push([f.metadata.timestamp, Buffer.from(f.data, "base64")]); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92 });
const stage = page.locator(".stage"), phase = (p) => page.waitForSelector(`.stage[data-phase="${p}"]`), wait = (ms) => page.waitForTimeout(ms), now = () => Date.now() / 1000;
const part = async (name, run) => { const t = now(); await run(); cuts.push([t, now()]); console.log(name, (now() - t).toFixed(1), "s"); };
const ball = () => page.locator(".slot img").evaluate((e) => { const q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, r: q.width / 2.2 }; });
let at = { x: W * .6, y: H * .6 }; const to = async (x, y, ms = 300) => { const n = Math.max(2, Math.round(ms / 16)), a = at, t = Date.now(); for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); await page.mouse.move(a.x + (x - a.x) * e, a.y + (y - a.y) * e); await wait(Math.max(0, t + i * 16 - Date.now())); } at = { x, y }; };
const mid = async (l) => { const q = await l.boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
const slide = async (l, stops) => { const q = await l.boundingBox(), v = await l.evaluate((e) => (e.value - e.min) / (e.max - e.min)), x = (k) => q.x + 17 + (q.width - 34) * k, y = q.y + q.height / 2; await to(x(v), y, 250); await page.mouse.down(); for (const [k, ms] of stops) await to(x(k), y, ms); await page.mouse.up(); };
let o = await ball(); await to(o.x, o.y + o.r * .1, 100);
await part("press the sea, let go", async () => { await wait(300); await page.mouse.down(); await wait(750); await page.mouse.up(); await wait(1500); });
await phase("done"); await wait(300); await part("the answer", () => wait(1000)); await wait(500);
await to(o.x + o.r * .55, o.y + o.r * .55, 60); await part("spin and glide", async () => { await page.mouse.down(); await to(o.x - o.r * .15, o.y + o.r * .5, 260); await page.mouse.up(); await wait(1500); });
const sound = stage.locator(".time button"); await to(...(await mid(sound)), 60); await part("sound on", async () => { await page.mouse.down(); await page.mouse.up(); await wait(350); });
await part("time and gauge hits", async () => { await slide(stage.getByRole("slider").first(), [[1, 1700], [0, 900]]); await wait(200); });
await stage.getByRole("button", { name: "Move one gauge’s clock" }).click(); await wait(700);
await part("one gauge's clock", async () => { await slide(stage.getByRole("slider").first(), [[.95, 1000], [.2, 1100]]); await wait(400); });
await stage.getByRole("button", { name: "Put it back" }).click(); await wait(600); await stage.getByRole("button", { name: "Beat the app" }).click(); await phase("guess"); await wait(200);
await part("gauges of a hidden wave", () => wait(2500)); await wait(3800); const seat = await page.evaluate(() => { const c = window.orphan, g = c.clay.beads[0], R = Math.PI / 180, a = g.lat * R, b0 = c.lat * R, d = (g.lon - c.lon) * R; return [Math.cos(a) * Math.sin(d), Math.cos(b0) * Math.sin(a) - Math.sin(b0) * Math.cos(a) * Math.cos(d)]; }); o = await ball();
let aim = null; for (let i = 0; i < 40 && !aim; i++) { const k = .16 + .05 * (i >> 3), u = seat[0] + k * Math.cos(i * Math.PI / 4), v = seat[1] + k * Math.sin(i * Math.PI / 4), q = [o.x + u * o.r, o.y - v * o.r]; if (Math.hypot(u, v) > .85) continue; await page.mouse.move(...q); if (await page.locator("canvas[role=img]").evaluate((e) => e.style.cursor === "pointer")) aim = q; } // open sea near the first gauge
await page.mouse.move(at.x, at.y); await wait(100); await part("your guess", async () => { await to(...aim, 350); await page.mouse.down(); await page.mouse.up(); await wait(500); await to(...(await mid(stage.getByRole("button", { name: "This is my guess" }))), 450); await page.mouse.down(); await page.mouse.up(); await wait(350); });
await phase("done"); await wait(900); await part("both distances", () => wait(1900)); console.log((await page.locator(".say").innerText()).replace(/\n+/g, " / "));
await cdp.send("Page.stopScreencast"); await b.close();
let list = "", n = 0, total = 0, last = ""; for (const [a, z] of cuts) { const inside = frames.filter(([t]) => t >= a && t < z), before = frames.filter(([t]) => t < a).at(-1); if (before) inside.unshift([a, before[1]]); total += z - a;
  inside.forEach(([t, d], i) => { last = join(dir, `${n++}.jpg`); writeFileSync(last, d); list += `file '${last}'\nduration ${Math.max(.001, (inside[i + 1]?.[0] ?? z) - t).toFixed(4)}\n`; }); }
writeFileSync(join(dir, "l.txt"), list + `file '${last}'\n`);
execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", join(dir, "l.txt"), "-t", total.toFixed(2), "-an", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=60,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", out]);
console.log(size, n, "frames", total.toFixed(1), "s");
