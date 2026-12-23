/** Makes src/data/worked.json, the example on /how. Run: npm run worked-example. tests/worked.test.ts redoes it. */
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { squareAt } from "../src/engine/grid";
import { handLegs } from "../src/engine/legs";
import { openTrips } from "../src/engine/load";
import type { EventFile } from "../src/engine/messages";

const LEGS = 5, WAVE = 2398, ELSEWHERE = { lat: 0, lon: 155 };
export async function worked() {
  const file = (n: string) => new URL(`../public/data/${n}`, import.meta.url);
  const raw = gunzipSync(readFileSync(file("depth_05deg.u16.gz")));
  const depth = Uint16Array.from({ length: raw.length / 2 }, (_, i) => raw.readUInt16LE(i * 2));
  const e = (JSON.parse(readFileSync(file("events.json"), "utf8")) as EventFile[]).find((x) => x.id === WAVE)!;
  const gauges = await Promise.all(e.gauges.map(async (g) => {
    const b = readFileSync(file(`tt/${g.node}.bin.gz`)), trip = await openTrips(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    const at = (p: { lat: number; lon: number }) => Math.round(trip[squareAt(p.lat, p.lon)]! * 60);
    return { place: g.place, clock: g.minutes, ...handLegs(depth, e.source, g, LEGS), app: at(e.source), elsewhere: at(ELSEWHERE) };
  }));
  return { id: WAVE, source: e.source, elsewhere: ELSEWHERE, gauges };
}
if (process.argv[1]?.endsWith("worked-example.ts")) void worked().then((w) => { writeFileSync(new URL("../src/data/worked.json", import.meta.url), JSON.stringify(w, null, 1) + "\n"); console.log(w.gauges.map((g) => [g.place, g.minutes, g.app, g.clock, g.elsewhere].join(" "))); });
