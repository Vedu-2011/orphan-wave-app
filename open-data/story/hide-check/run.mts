// Plan: PLAN.md. Usage: APP=<app folder> tsx run.mts <seed> <spots> <shard> <shards> <out.json>
import { readFileSync, writeFileSync } from "node:fs";
const A = process.env.APP!, [seed, n, shard, shards] = process.argv.slice(2, 6).map(Number) as [number, number, number, number];
const E = (f: string) => import(`${A}/src/engine/${f}.ts`), J = (f: string) => JSON.parse(readFileSync(`${A}/public/data/${f}`, "utf8"));
const { hideAndFind } = await E("hide"), { buildSea, tripTimes } = await E("travelTime"), { kmBetween, spotOf } = await E("grid"), { seeded } = await E("network"), { openU16 } = await E("load");
const raw = readFileSync(`${A}/public/data/depth_05deg.u16.gz`), depth = Float32Array.from(await openU16(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer));
const sea = buildSea(depth), network = J("network.json"), settings = J("settings.json"), kept = new Map<number, Float32Array>();
const trip = (s: number) => { let t = kept.get(s); if (!t) kept.set(s, (t = tripTimes(sea, s))); return t!; };
// Every shard draws the same list, then does its own share.
const next = seeded(seed), top = 60, squares: number[] = [], upTo: number[] = []; let sum = 0;
depth.forEach((d, s) => { const { lat } = spotOf(s); if (d > 0 && Math.abs(lat) <= top) { sum += Math.cos(lat * Math.PI / 180); squares.push(s); upTo.push(sum); } });
const draw = () => { const x = next() * sum; let a = 0, b = upTo.length - 1; while (a < b) { const m = (a + b) >> 1; if (upTo[m]! > x) b = m; else a = m + 1; } return squares[a]!; };
// Which squares can hear a gauge: joined by water to one of the gauges' trip maps.
const { nearestSea } = await E("grid"), heard = new Uint8Array(depth.length);
for (const g of network.gauges) { const q = nearestSea((s: number) => depth[s]! > 0, g); if (q < 0 || heard[q]) continue; trip(q).forEach((h, s) => { if (Number.isFinite(h)) heard[s] = 1; }); }
let skipped = 0; const spots: number[] = [];
while (spots.length < n) { const s = draw(); if (heard[s]) spots.push(s); else skipped++; }
const rows = [];
for (let i = shard; i < n; i += shards) {
  const at = spotOf(spots[i]!), row: Record<string, unknown> = { i, ...at };
  for (const broken of [false, true]) {
    const r = hideAndFind(sea, network, settings, at, i + 1, broken, trip)!;
    if (kmBetween(r.source, at) > 1) throw new Error("spot moved");
    const first = r.gauges.reduce((a: { hours: number }, g: { hours: number }) => (g.hours < a.hours ? g : a));
    Object.assign(row, { [broken ? "broken" : "usual"]: { km: kmBetween(r.found.pin, r.source), answered: r.found.answered, gauges: r.gauges.length, first_km: kmBetween(first, r.source) } });
  }
  kept.delete(spots[i]!); rows.push(row);
}
writeFileSync(process.argv[6]!, JSON.stringify({ seed, n, skipped, rows }));
