/**
 * Orphan Wave on the command line. A CSV of gauge, latitude, longitude, time goes in; a map of where the wave started comes out.
 *   npm run find -- examples/alaska-1946.csv map.svg
 * It uses the same solver and settings as the web page, and the same fine sea map the page's trip times were made with.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { openU16 } from "../src/engine/load";
import { locate } from "../src/engine/locate";
import type { Settings } from "../src/engine/types";
import { openFine } from "./fine";
import { geojson, Oops, readCsv, svg, WARNING } from "./lib";

const HELP = `Finds where a past tsunami started, from the times it reached each gauge.

  npm run find -- <gauges.csv> [map.svg or map.geojson]

The CSV needs a first line of: gauge,latitude,longitude,time
Times can be minutes (174), hours and minutes (2:54), or UTC dates (1946-04-01T15:23Z).
Only the gaps between them matter, so any shared zero works.

${WARNING}`;
const data = (n: string) => readFileSync(new URL(`../public/data/${n}`, import.meta.url));
const REACH_KM = 60; // the data project's limit for how far a gauge may sit from open sea
const place = (lat: number, lon: number) => `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}`;

export async function find(csv: string, now = Date.now(), step: (n: number, of: number) => void = () => {}) {
  const { rows, zero } = readCsv(csv, now), b = data("depth_05deg.u16.gz");
  const depth = await openU16(new Uint8Array(b).buffer), set = JSON.parse(data("settings.json").toString()) as Settings;
  const fine = openFine(readFileSync(new URL("sea-fine.bin.gz", import.meta.url)));
  const squares = rows.map((r) => {
    const near = fine.snap(r, REACH_KM);
    if (!near) throw new Oops(`${r.gauge} (${r.lat}, ${r.lon}) is more than ${REACH_KM} km from any sea on my map, which runs from 80° S to 80° N. Check that latitude and longitude are not swapped.`);
    return near.square;
  });
  const found = locate(rows.map((r, i) => { step(i + 1, rows.length); return { hours: r.hours, trip: fine.trips(squares[i]!) }; }), set);
  if (!found) throw new Oops("No single spot in the sea can reach all of these gauges. One of them may be on a lake or a closed sea.");
  const spot = place(found.pin.lat, found.pin.lon);
  const began = zero === null ? `minute ${Math.round(found.startHours * 60)} on your clock` : `${new Date(zero + found.startHours * 3.6e6).toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const why = found.why === "few-gauges" ? `I need at least ${set.min_gauges} gauges and you gave ${rows.length}.`
    : found.why === "wide-patch" ? `Places up to ${Math.round(found.patchKm).toLocaleString("en-US")} km apart fit these clocks almost equally well.`
    : `Even at the best spot, the gauges disagree by ${Math.round(found.disagreeMin)} minutes on when the wave began.`;
  const title = found.answered ? `Best fit: the wave started near ${spot}` : "Can’t tell where the wave started";
  const text = found.answered
    ? `${title}\nCounting back from there, it left at about ${began}. If that spot is in shallow water, the time can be hours early.\nThe gauges disagree by ${Math.round(found.disagreeMin)} minutes there. Spots within about ${Math.round(found.patchKm)} km fit almost as well.\nA pin can still be far off. Read "Where it fails" on the site.`
    : `${title}\n${why}\nThe best single spot is ${spot}, but don’t trust it.`;
  return { rows, depth, found, title, text: `${text}\n${WARNING}` };
}

async function main([from, to = "source-map.svg", ...rest]: string[]) {
  if (!from || from === "--help" || from === "-h") return console.log(HELP);
  const kind = extname(to).toLowerCase();
  if (rest.length) throw new Oops("I take one CSV file and one map name. Put quotes around a name that has spaces.");
  if (![".svg", ".geojson"].includes(kind)) throw new Oops(`The map name "${to}" should end in .svg or .geojson`);
  if (resolve(from) === resolve(to)) throw new Oops("The map would write over your gauge file. Give it another name.");
  let csv: string;
  try { csv = readFileSync(from, "utf8"); } catch { throw new Oops(`I can't open "${from}". Check the name and the folder.`); }
  const r = await find(csv, Date.now(), (n, of) => { if (process.stderr.isTTY) process.stderr.write(`\rTracing back from gauge ${n} of ${of}${n === of ? "\n" : ""}`); });
  try { writeFileSync(to, kind === ".svg" ? svg(r.depth, r.rows, r.found, r.title) : geojson(r.rows, r.found)); } catch { throw new Oops(`I can't save "${to}". Check that the folder exists.`); }
  console.log(`${r.text}\n\nMap saved: ${to}`);
}
if (process.argv[1]?.endsWith("find.ts")) main(process.argv.slice(2)).catch((e: unknown) => {
  console.error(e instanceof Oops ? e.message : "Something went wrong on my side. Run npm install, then try again.");
  process.exitCode = 1;
});
