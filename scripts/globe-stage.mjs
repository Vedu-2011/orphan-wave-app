// Opens the clay globe in Playwright's own headless browser. Used by the picture scripts.
import { build } from "esbuild"; import { chromium } from "@playwright/test"; import { readFileSync } from "node:fs";
export async function openStage(size, wide = 4096, dpr = 2, bg = "transparent") {
  const js = (await build({ entryPoints: ["scripts/globe-stage.ts"], bundle: true, write: false, format: "iife" })).outputFiles[0].text;
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: dpr });
  page.on("pageerror", (e) => console.log("PAGE", e.message)); page.on("console", (m) => m.type() === "error" && console.log(m.text()));
  await page.route("http://stage/**", (r) => { const p = new URL(r.request().url()).pathname; return p === "/" ? r.fulfill({ contentType: "text/html", body: `<body style="margin:0;background:${bg}"><canvas></canvas>` }) : r.fulfill({ body: readFileSync("public" + p) }); });
  await page.goto("http://stage/"); await page.addScriptTag({ content: js });
  await page.evaluate(([s, w]) => window.start(s, w), [size, wide]);
  return { browser, page };
}
