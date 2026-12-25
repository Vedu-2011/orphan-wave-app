// Photographs one part of a page. node scripts/part.mjs <out.png> <w> <h> <selector> [base]
import { chromium } from "@playwright/test";
const [out, w, h, q, base = "http://localhost:3160"] = process.argv.slice(2), b = await chromium.launch({ args: ["--use-angle=metal", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, reducedMotion: "reduce" }); await p.goto(base); await p.waitForTimeout(2500);
await p.locator(q).first().screenshot({ path: out }); await b.close();
