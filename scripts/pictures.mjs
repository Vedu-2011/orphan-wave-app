// Takes the still pictures the site shows before (or instead of) the live globe.
// Run: node scripts/pictures.mjs [opening|waves|how|misses|share] (all of them with no word)
// The waves with no sure start need the solver too: node --import tsx scripts/pictures.mjs orphans
import sharp from "sharp"; import { gunzipSync, gzipSync } from "node:zlib"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { openStage } from "./globe-stage.mjs";
const only = process.argv[2], want = (n) => !only || only === n;
const events = JSON.parse(readFileSync("public/data/events.json", "utf8"));
const { browser, page } = await openStage(1100, 4096, 2);
const shot = async (file, o, width = 1500, quality = 82) => {
  await page.evaluate((o) => window.shoot(o), o);
  const png = await page.screenshot({ omitBackground: true }); const r = await sharp(png).resize(width).webp({ quality, alphaQuality: 90, effort: 6 }).toFile(file); console.log(file, Math.round(r.size / 1024), "KB");
};
const trip = (layer, at) => page.evaluate(([l, a]) => window.trip(l, a), [layer, at]);
const beads = (e, hours) => e.gauges.map((g) => ({ lat: g.lat, lon: g.lon, lit: Math.max(0, Math.min(1, (hours - g.minutes / 60 + .3) / .6)) }));
const R = Math.PI / 180, V = (q) => [Math.cos(q.lat * R) * Math.cos(q.lon * R), Math.cos(q.lat * R) * Math.sin(q.lon * R), Math.sin(q.lat * R)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// A picture with a dotted line over the ball from the pin to the recorded source, so the size of the miss can be seen.
const gap = async (file, e, o, width = 900) => {
  const { at } = o, east = [-Math.sin(at.lon * R), Math.cos(at.lon * R), 0], north = [-Math.sin(at.lat * R) * Math.cos(at.lon * R), -Math.sin(at.lat * R) * Math.sin(at.lon * R), Math.cos(at.lat * R)];
  const xy = (q) => { const l = Math.hypot(...q); return [1100 + 1000 * dot(q, east) / l, 1100 - 1000 * dot(q, north) / l]; }, a = V(e.result.pin), b = V(e.source), line = Array.from({ length: 41 }, (_, i) => xy(a.map((x, k) => x * (1 - i / 40) + b[k] * i / 40))), [sx, sy] = xy(b);
  await page.evaluate((x) => window.shoot(x), o);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2200" height="2200"><g fill="none" stroke-linecap="round"><path d="M${line.map((q) => q.join(" ")).join("L")}" stroke="#fffaf3" stroke-width="11" stroke-dasharray="1 30"/><circle cx="${sx}" cy="${sy}" r="36" stroke="#2a1b16" stroke-width="24"/><circle cx="${sx}" cy="${sy}" r="36" stroke="#fffaf3" stroke-width="12"/></g></svg>`;
  await sharp(await sharp(await page.screenshot({ omitBackground: true })).composite([{ input: Buffer.from(svg) }]).png().toBuffer()).resize(width).webp({ quality: 74, alphaQuality: 90, effort: 6 }).toFile(file);
};
// The first view: the 2002 wave, 5.5 hours out, at rest. App.tsx opens the live globe on this same spot and hour (OPENING, REST_H), a tenth of air round the ball.
if (want("opening")) {
  const e = events.find((x) => x.id === 2398); await trip(0, e.source);
  writeFileSync("public/look/opening-trip.bin.gz", gzipSync(Buffer.from(await page.evaluate((a) => window.packed(a), e.source)), { level: 9 }));
  await shot("public/look/opening.webp", { size: 1100, r: 500, at: { lat: 10, lon: 168 }, scene: { waves: [{ layer: 0, hours: 5.5 }], out: 1, lift: 1 } }, 1500, 78);
}

// Six real waves: a ring for every two hours, out from the recorded source, from my own travel times.
const SIX = { 2398: [{ lat: 4, lon: 150 }, 6], 1762: [{ lat: 28, lon: -160 }, 9], 5413: [{ lat: 22, lon: 160 }, 9], 1902: [{ lat: -18, lon: -100 }, 11], 5802: [{ lat: -38, lon: -22 }, 9], 2257: [{ lat: 40, lon: -168 }, 9] };
if (want("waves")) for (const [id, [at, hours]] of Object.entries(SIX)) {
  const e = events.find((x) => x.id === Number(id)); await trip(0, e.source);
  const big = e.result.missKm > 1000, scene = { waves: [{ layer: 0, hours }], out: 1, lift: 1, rings: 2, source: big ? null : e.source, pin: e.result.pin, beads: beads(e, 99) }, o = { size: 1100, r: 500, at, scene };
  for (const [name, w] of [[`wave-${id}`, 900], [`wave-${id}-big`, 1500]]) await (big ? gap(`public/look/${name}.webp`, e, o, w) : shot(`public/look/${name}.webp`, o, w, 74));
  await sharp(`public/look/wave-${id}.webp`).resize(200).webp({ quality: 74, alphaQuality: 90 }).toFile(`public/look/wave-${id}-small.webp`);
}
// How it works, in three pictures of one wave, Japan 2011: 8 hours out, back to 4 hours, back to 0.
if (want("how")) {
  mkdirSync("public/look/how", { recursive: true });
  const e = events.find((x) => x.id === 5413), at = { lat: 14, lon: 172 }, back = (t) => e.gauges.slice(0, 12).map((g, k) => ({ layer: k + 1, hours: g.minutes / 60 - t }));
  await trip(0, e.source); for (const [i, g] of e.gauges.slice(0, 12).entries()) await trip(i + 1, g);
  const frame = (n, scene) => shot(`public/look/how/${n}.webp`, { size: 1100, r: 500, at, scene }, 1100, 74);
  await frame("out", { waves: [{ layer: 0, hours: 8 }], out: 1, lift: 1, source: e.source, beads: beads(e, 8) });
  await frame("back", { waves: back(4), out: 0, lift: 1, beads: beads(e, 99) });
  await frame("meet", { waves: back(0), out: 0, lift: .6, beads: beads(e, 99), pin: e.result.pin, source: e.source });
}
// The seven worst misses: the pin, the recorded source and the gauges.
if (want("misses")) for (const e of events.filter((x) => x.group === "fresh" && x.result.missKm > 1000)) {
  const a = V(e.result.pin), b = V(e.source), v = a.map((x, i) => x + b[i]);
  const at = { lat: Math.atan2(v[2], Math.hypot(v[0], v[1])) / R, lon: Math.atan2(v[1], v[0]) / R };
  await gap(`public/look/miss-${e.id}.webp`, e, { size: 1100, r: 500, at, scene: { pin: e.result.pin, beads: beads(e, 99) } });
}
// The waves with no sure start: the glow over the area that fits nearly as well, the gauges, and a pin only if the app gave one.
// Four of the areas are too small to see on a whole globe, so those are close-ups in a round window. A number after the word redoes one wave.
if (only === "orphans") {
  const { find } = await import("../cli/find.ts"), { spotOf } = await import("../src/engine/grid.ts"), { strengths } = await import("../src/components/glow.ts"), { openFine } = await import("../cli/fine.ts"), CLOSE = { 2129: [2700, { lat: -33.4, lon: 24.6 }], 6008: [7000, { lat: 48.6, lon: -123.6 }], 5483: [1400, { lat: 30.5, lon: -71 }], 5988: [3000, { lat: -37.2, lon: -58.6 }] };
  const fine = openFine(gunzipSync(readFileSync("cli/sea-fine.bin.gz"))), set = JSON.parse(readFileSync("public/data/settings.json", "utf8"));
  for (const o of JSON.parse(readFileSync("orphans/results.json", "utf8")).filter((x) => !process.argv[3] || x.event_id === Number(process.argv[3]))) {
    const { found, rows } = await find(readFileSync(`orphans/examples/${o.event_id}.csv`, "utf8"), undefined, undefined, true), pin = found.answered ? found.pin : null, file = `public/look/orphan-${o.event_id}.webp`, close = CLOSE[o.event_id];
    const much = strengths(found.patch, rows.map((r) => ({ hours: r.hours, trip: fine.trips(fine.snap(r, 60).square) })), found.cost, set); // as bright as on the globe
    await page.evaluate(([p, m]) => window.patch(p, m), [[...found.patch], [...much]]);
    const beads = rows.map((r) => ({ lat: r.lat, lon: r.lon, lit: 1 }));
    if (!close) { await shot(file, { size: 1100, r: 500, at: found.pin, scene: { patch: 1, beads, pin } }, 900, 74); continue; }
    const [r, at] = close, k = 2 * r; // the dots are drawn on top here, because the globe's own beads and pin grow with the zoom
    const xy = (q) => { const v = V(q); return [1100 + k * dot(v, [-Math.sin(at.lon * R), Math.cos(at.lon * R), 0]), 1100 - k * dot(v, [-Math.sin(at.lat * R) * Math.cos(at.lon * R), -Math.sin(at.lat * R) * Math.sin(at.lon * R), Math.cos(at.lat * R)])]; };
    const at2 = (q, d, more) => { const [x, y] = xy(q); return `<circle cx="${x}" cy="${y}" r="${d}" ${more}/>`; };
    const corner = (q, a, b) => xy({ lat: q.lat + a, lon: q.lon + b }).join(" ");
    const tint = (m) => { const x = Math.max(0, Math.min(1, (m - .05) / .9)), g = x * x * (3 - 2 * x); return `rgb(${[[41, 204], [168, 247], [230, 242]].map(([a, b]) => Math.round(a + (b - a) * g))})`; }; // the glow's own colors, lit blue to pale, see clay.ts
    const glow = `<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${k * R * .06}"/></filter><g filter="url(#soft)" opacity=".8">${[...found.patch].map((q, i) => { const p = spotOf(q); return `<path fill="${tint(much[i])}" d="M${corner(p, -.26, -.26)}L${corner(p, -.26, .26)}L${corner(p, .26, .26)}L${corner(p, .26, -.26)}Z"/>`; }).join("")}</g>`; // squares on the coast reach over the land
    const marks = glow + beads.map((b) => at2(b, 24, 'fill="#fffaf3" stroke="#a98672" stroke-width="8"')).join("") + (o.noaa_km && pin ? at2({ lat: -35.616, lon: 20.267 }, 36, 'fill="none" stroke="#2a1b16" stroke-width="30"') + at2({ lat: -35.616, lon: 20.267 }, 36, 'fill="none" stroke="#fffaf3" stroke-width="15"') : "") + (pin ? at2(pin, 36, 'fill="#d8321c" stroke="#fffaf3" stroke-width="12"') : "");
    await page.evaluate((x) => window.shoot(x), { size: 1100, r, at, scene: {} });
    const svg = (x) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2200" height="2200">${x}</svg>`) });
    await sharp(await sharp(await page.screenshot({ omitBackground: true })).composite([svg(marks), { ...svg('<circle cx="1100" cy="1100" r="1000"/>'), blend: "dest-in" }]).png().toBuffer()).resize(900).webp({ quality: 74, alphaQuality: 90, effort: 6 }).toFile(file); console.log(file);
  }
}
// The link picture and the icons.
if (want("share")) {
  const e = events.find((x) => x.id === 2398); await trip(0, e.source);
  const ball = async (o, w) => { await page.evaluate((o) => window.shoot(o), o); return sharp(await page.screenshot({ omitBackground: true })).resize(w).png(); };
  const wave = { waves: [{ layer: 0, hours: 5 }], out: 1, lift: 1, source: null, beads: [] };
  const big = await (await ball({ size: 1100, r: 500, at: { lat: 4, lon: 158 }, scene: wave }, 860)).toBuffer(), font = readFileSync("node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2").toString("base64");
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${font});font-weight:400 900}body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;font-family:S;color:#2a1b16;background:#f8ebdc}h1{position:absolute;left:64px;bottom:120px;margin:0;font:800 86px/.94 S;letter-spacing:-.045em;z-index:1}i{font-style:normal;color:#9c4a27}p{position:absolute;left:66px;bottom:52px;margin:0;font:700 28px S;letter-spacing:-.02em}img{position:absolute;right:-250px;top:-110px}</style><img src="data:image/png;base64,${big.toString("base64")}"><h1>Hide a<br>tsunami.<br><i>I’ll find where<br>it began.</i></h1><p>Orphan Wave</p>`);
  await p.waitForTimeout(300); await p.screenshot({ path: "src/app/opengraph-image.jpg", type: "jpeg", quality: 86 });
  const dot = { size: 1100, r: 530, at: { lat: 0, lon: 160 }, scene: { ...wave, waves: [{ layer: 0, hours: 4 }] } };
  await (await ball(dot, 96)).toFile("src/app/icon.png");
  await sharp({ create: { width: 180, height: 180, channels: 3, background: "#f8ebdc" } }).composite([{ input: await (await ball(dot, 156)).toBuffer() }]).png().toFile("src/app/apple-icon.png");
}
await browser.close();
