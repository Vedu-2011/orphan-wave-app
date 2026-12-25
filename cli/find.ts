/**
 * Orphan Wave on the command line. A CSV of gauge, latitude, longitude, time goes in; a map of where the wave started comes out.
 *   npm run find -- examples/bismarck-2002.csv map.svg
 * It uses the same solver and settings as the web page, and the same fine sea map the page's trip times were made with.
 */
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { openU16 } from "../src/engine/load";
import type { Settings } from "../src/engine/types";
import { openFine } from "./fine";
import { AskMidnight, geojson, HIDDEN, Oops, readCsv, svg, WARNING } from "./lib";
import { solve } from "./solve";

const HELP = `Finds where a past tsunami started, from the times it reached each gauge.

  npm run find -- <gauges.csv> [map.svg or map.geojson] [--times-ok]

The CSV needs a first line of: gauge,latitude,longitude,time
Times can be minutes (174), hours and minutes (2:54), or UTC dates (1946-04-01T15:23Z).
Past midnight keep counting: 0:10 the next day is 24:10. I ask about times under 24:00. If they are right, add --times-ok.
Only the gaps between them matter, so any shared zero works.

${WARNING}`;
const data = (n: string) => readFileSync(new URL(`../public/data/${n}`, import.meta.url));

export async function find(csv: string, now = Date.now(), step: (n: number, of: number) => void = () => {}, timesOk = false) {
  const readings = readCsv(csv, now); // a mistake in the file should show before the slow part
  const depth = await openU16(new Uint8Array(data("depth_05deg.u16.gz")).buffer), set = JSON.parse(data("settings.json").toString()) as Settings;
  const fine = openFine(gunzipSync(readFileSync(new URL("sea-fine.bin.gz", import.meta.url))));
  const s = solve(readings, set, fine, step, timesOk);
  return { ...s, depth, text: [s.title, ...s.lines, ...(s.zero === null ? ["Your times have no date, so I can’t check that this wave is long over. That part is up to you."] : []), WARNING].join("\n") };
}

/** The same file, also by another name: a link, or other capital letters on a Mac. */
export const same = (a: string, b: string) => { try { const x = statSync(a), y = statSync(b); return x.dev === y.dev && x.ino === y.ino; } catch { return resolve(a) === resolve(b); } };
/** A file name as one word for a shell, whatever is in it. Hidden codes are never printed, so they go before the quotes are chosen. */
export function word(name: string) {
  const f = name.replace(HIDDEN, "");
  return /["$`!~]|\\[\\\n]|\\$/.test(f) ? `'${f.replaceAll("'", "'\\''")}'` : /[^\w./-]/.test(f) ? `"${f}"` : f;
}
export async function main(args: string[]) {
  const [from, to = "source-map.svg", ...rest] = args.filter((a) => a !== "--times-ok");
  if (!from || from === "--help" || from === "-h") return console.log(HELP);
  const kind = extname(to).toLowerCase();
  if (rest.length) throw new Oops("I take one CSV file and one map name. Put quotes around a name that has spaces.");
  if (![".svg", ".geojson"].includes(kind)) throw new Oops(`The map name "${to}" should end in .svg or .geojson`);
  if (same(from, to)) throw new Oops("The map would write over your gauge file. Give it another name.");
  let csv: string;
  try { csv = readFileSync(from, "utf8"); } catch { throw new Oops(`I can't open "${from}". Check the name and the folder.`); }
  const again = `npm run find -- ${[from, to].map(word).join(" ")} --times-ok`; // in full, since npm keeps the flag for itself without the --
  const r = await find(csv, Date.now(), (n, of) => { if (process.stderr.isTTY) process.stderr.write(`\rTracing back from gauge ${n} of ${of}${n === of ? "\n" : ""}`); }, args.includes("--times-ok")).catch((e: unknown) => { throw e instanceof AskMidnight ? new Oops(`${e.message}\n\nIf ${e.when}, run:\n  ${again}`) : e; });
  try { writeFileSync(to, kind === ".svg" ? svg(r.depth, r.rows, r.found, r.title) : geojson(r.rows, r.found)); } catch { throw new Oops(`I can't save "${to}". Check that the folder exists.`); }
  console.log(`${r.text}\n\nMap saved: ${to}`.replace(HIDDEN, ""));
}
if (process.argv[1]?.endsWith("find.ts")) main(process.argv.slice(2)).catch((e: unknown) => {
  console.error(e instanceof Oops ? e.message.replace(HIDDEN, "") : "Something went wrong on my side. Run npm install, then try again.");
  process.exitCode = 1;
});
