import { kmBetween, spotOf, wrapLon } from "../src/engine/grid";
import { COLS, ROWS, type Found, type Spot } from "../src/engine/types";

/** A mistake in the person's file, told in plain words. */
export class Oops extends Error {}
/** 0:50 looks the same on both sides of midnight. Reading it as the wrong day can move the spot thousands of kilometres, so ask. */
export class AskMidnight extends Oops {
  /** The two answers, and how the first one reads in a sentence. */
  yes: string; no: string; when: string;
  constructor(firstDay: Row[], oneDay: boolean) {
    const some = [...firstDay].sort((a, b) => a.hours - b.hours).slice(0, SHOWN), more = firstDay.length - some.length; // a missed one is most likely early in the day
    const named = some.map((r) => { const m = Math.round(r.hours * 60); return `${r.gauge} ${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; }).join(", ");
    super(oneDay ? "Does this list run past midnight into the next day? I can’t tell 0:10 from 0:10 the next day, and a mix-up can move the spot thousands of kilometres. If it does, keep counting: 0:10 the next day is 24:10."
      : `I read these times as the first day: ${named}${more ? `, and ${more} later` : ""}. Is that right? A next-day time read as the first day can move the spot thousands of kilometres. Add 24 hours to any that are from the next day: 0:10 is 24:10.`);
    [this.yes, this.no, this.when] = oneDay ? ["No, it’s all one day", "Yes, I’ll fix them", "it is all one day"] : ["Yes, all the first day", "No, I’ll fix them", "that is right"];
  }
}
export type Row = { gauge: string; lat: number; lon: number; hours: number };
export type Readings = { rows: Row[]; /** the moment hours are counted from, in ms, when the file has real dates */ zero: number | null; /** gauges with a time like 23:50, under 24:00. Any of them could really be the next day */ firstDay: Row[] };
export const WARNING = "For past waves only. In a real event follow official warnings.";
/** Far more than 200 gauges need, and small enough to read at once. */
export const LONGEST = 500_000, TOO_LONG = "That list is too big. I take up to 200 gauges, and files up to 500 KB.";
const MOST = 200, QUIET_DAYS = 30, SAME_KM = 0.1, SHOWN = 6;

/** Hidden codes in someone else's file could clear or rewrite a terminal, turn a name back to front, or make a map that won't open. No name needs them. */
export const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufffe\uffff]/g;
/** Splits CSV text into cells. Handles "quoted, cells", Windows line ends, and tabs or semicolons from a spreadsheet. Keeps each row's line number. */
function cells(raw: string) {
  const text = raw.replace(/\r\n?/g, "\n").replace(HIDDEN, "");
  const top = text.trimStart().split("\n", 1)[0]!, comma = top.includes(",") ? "," : top.includes("\t") ? "\t" : top.includes(";") ? ";" : ",";
  const out: { line: number; cells: string[] }[] = [];
  let row: string[] = [], cell = "", quoted = false, line = 1, began = 1;
  // A name with line breaks or a long gap inside its quotes could pass for a line of the tool's own words. The five codes are letters that look blank.
  const endCell = () => { row.push(cell.replace(/[\s\u2800\u3164\uffa0\u115f\u1160]+/g, " ").trim()); cell = ""; };
  const endRow = () => { endCell(); if (row.some(Boolean)) out.push({ line: began, cells: row }); row = []; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === "\n") line++;
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === comma) endCell();
    else if (c === "\n") { endRow(); began = line; }
    else cell += c;
  }
  if (quoted) throw new Oops(`Line ${began}: a quote mark is never closed.`);
  endRow();
  return out;
}
const COLUMNS = { gauge: ["gauge", "name", "place"], lat: ["latitude", "lat"], lon: ["longitude", "lon", "lng"], time: ["time"] };
const number = (raw: string, s = raw.replace(/^\u2212/, "-")) => (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN);

function time(s: string): { kind: "count" | "date"; hours: number; clock?: true } | null {
  if (/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return { kind: "count", hours: Number(s) / 60 };
  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(s);
  if (clock) return { kind: "count", hours: Number(clock[1]) + Number(clock[2]) / 60, clock: true };
  const date = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?Z$/.exec(s);
  if (!date) return null;
  const [y, mo, d, h, mi, sec] = date.slice(1).map((x) => Number(x ?? 0)) as [number, number, number, number, number, number];
  const at = new Date(Date.UTC(2000, mo - 1, d, h, mi, sec)); at.setUTCFullYear(y, mo - 1, d);
  return at.getUTCMonth() === mo - 1 && at.getUTCDate() === d && h < 24 && mi < 60 && sec < 60 ? { kind: "date", hours: at.getTime() / 3.6e6 } : null;
}

export function mustBePast(at: number, now: number) {
  if (at > now - QUIET_DAYS * 864e5) throw new Oops(`This tool is for past waves only, at least ${QUIET_DAYS} days old. For a wave happening now, follow official warnings.`);
}
export function readCsv(text: string, now: number): Readings {
  if (text.length > LONGEST) throw new Oops(TOO_LONG);
  const [head, ...body] = cells(text.replace(/^\uFEFF/, ""));
  if (!head) throw new Oops("The list is empty.");
  const names = head.cells.map((c) => c.toLowerCase());
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, words]) => {
    const i = names.findIndex((n) => words.includes(n));
    if (i < 0) throw new Oops(`I can't find a "${words[0]}" column. The first line should be: gauge,latitude,longitude,time`);
    return [k, i];
  })) as Record<keyof typeof COLUMNS, number>;
  if (!body.length) throw new Oops("There are no gauges under the first line.");
  if (body.length > MOST) throw new Oops(`That is ${body.length} gauges. The most I take is ${MOST}.`);
  let kind = ""; const firstDay: Row[] = [];
  const rows = body.map(({ line, cells: c }) => {
    const get = (k: keyof typeof COLUMNS) => c[at[k]] ?? "", gauge = get("gauge") || `Gauge on line ${line}`;
    const lat = number(get("lat")), lon = number(get("lon")), t = time(get("time"));
    if (!(Math.abs(lat) <= 90)) throw new Oops(`Line ${line} (${gauge}): latitude "${get("lat")}" should be a number from -90 to 90.`);
    if (!(lon >= -180 && lon <= 360)) throw new Oops(`Line ${line} (${gauge}): longitude "${get("lon")}" should be a number from -180 to 180. West is minus.`);
    if (!t) throw new Oops(`Line ${line} (${gauge}): I can't read the time "${get("time")}". Use minutes (174), hours and minutes (2:54), or a UTC date (1946-04-01T15:23Z).`);
    if (kind && t.kind !== kind) throw new Oops(`Line ${line} (${gauge}): some times are dates and some are not. Use one kind for every gauge.`);
    kind = t.kind;
    const row = { gauge, lat, lon, hours: t.hours }; if (t.clock && t.hours < 24) firstDay.push(row);
    return row;
  });
  // The same gauge twice is one witness, not two. Counting it twice would slip past the four-gauge limit.
  rows.forEach((r, i) => {
    const j = rows.findIndex((q) => kmBetween(q, r) < SAME_KM);
    if (j < i) throw new Oops(`Lines ${body[j]!.line} and ${body[i]!.line} (${r.gauge}) are the same place. Keep one time for each gauge, the first arrival.`);
  });
  if (kind !== "date") return { rows, zero: null, firstDay };
  const first = rows.reduce((a, r) => Math.min(a, r.hours), Infinity), last = rows.reduce((a, r) => Math.max(a, r.hours), -Infinity);
  mustBePast(last * 3.6e6, now);
  return { rows: rows.map((r) => ({ ...r, hours: r.hours - first })), zero: first * 3.6e6, firstDay };
}

const round = (n: number, d = 4) => Number(n.toFixed(d));
const point = (p: Spot) => ({ type: "Point", coordinates: [round(wrapLon(p.lon)), round(p.lat)] });

export function geojson(rows: Row[], found: Found) {
  const squares = [...found.patch].map((s) => {
    const { lat, lon } = spotOf(s), h = 0.25;
    return [[[lon - h, lat - h], [lon + h, lat - h], [lon + h, lat + h], [lon - h, lat + h], [lon - h, lat - h]]];
  });
  const feature = (geometry: object, properties: object) => ({ type: "Feature", geometry, properties });
  return JSON.stringify({
    type: "FeatureCollection",
    features: [
      feature({ type: "MultiPolygon", coordinates: squares }, { what: "squares that fit almost as well", within_km: found.patchKm }),
      feature(point(found.pin), { what: found.answered ? "pin" : "best single spot, not an answer", answered: found.answered, disagree_min: found.disagreeMin, note: WARNING }),
      ...rows.map((r) => feature(point(r), { what: "gauge", name: r.gauge })),
    ],
  }) + "\n";
}

export const safe = (s: string) => s.replace(HIDDEN, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** A flat world map with the pin's longitude in the middle: 2 units per square, north up. */
export function svg(depth: ArrayLike<number>, rows: Row[], found: Found, title: string) {
  const shift = COLS / 2 - (found.square % COLS), S = 2, W = COLS * S, H = ROWS * S, TOP = 64, FOOT = 40;
  const path = (inside: (s: number) => boolean) => {
    let d = "";
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const is = (x: number) => inside(r * COLS + ((x - shift + 2 * COLS) % COLS));
      if (!is(c)) continue;
      const from = c; while (c + 1 < COLS && is(c + 1)) c++;
      d += `M${from * S} ${(ROWS - 1 - r) * S}h${(c - from + 1) * S}v${S}h-${(c - from + 1) * S}z`;
    }
    return d;
  };
  const patch = new Set(found.patch);
  const xy = (p: Spot) => [round(((((p.lon + 180) / 0.5 + shift) % COLS + COLS) % COLS) * S, 1), round((75 - p.lat) / 0.5 * S, 1)] as const;
  const taken: [number, number, number][] = [], [px, py] = xy(found.pin);
  const label = (name: string, x: number, y: number) => {
    const wide = name.length * 7.5 + 12, left = x + wide > W, from = left ? x - wide : x;
    if (taken.some(([a, b, w]) => Math.abs(b - y) < 16 && from < a + w && a < from + wide) || (Math.abs(py - 14 - y) < 26 && from < px + 14 && px - 14 < from + wide)) return "";
    taken.push([from, y, wide]);
    return `<text x="${left ? x - 9 : x + 9}" y="${y + 4}" stroke="#2a1b16" stroke-width="3" stroke-linejoin="round" paint-order="stroke"${left ? ' text-anchor="end"' : ""}>${safe(name)}</text>`;
  };
  const dots = rows.map((r) => { const [x, y] = xy(r); return `<g><title>${safe(r.gauge)}</title><circle cx="${x}" cy="${y}" r="5" fill="#fff6e8" stroke="#2a1b16" stroke-width="2"/>${label(r.gauge, x, y)}</g>`; }).join("\n");
  const pin = found.answered ? `<path transform="translate(${px} ${py})" d="M0 0C-3-9-11-14-11-23a11 11 0 0 1 22 0C11-14 3-9 0 0z" fill="#de360a" stroke="#2a1b16" stroke-width="2"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + TOP + FOOT}" font-family="Schibsted Grotesk, Helvetica, Arial, sans-serif" font-size="14" fill="#fffaf3">
<title>${safe(title)}</title>
<rect width="100%" height="100%" fill="#2a1b16"/>
<text x="24" y="42" font-size="26" font-weight="700">${safe(title)}</text>
<svg y="${TOP}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#2453c4"/>
<path fill="#f3d2ae" d="${path((s) => !(depth[s]! > 0))}"/>
<path fill="#de360a" fill-opacity=".55" d="${path((s) => patch.has(s))}"/>
${dots}
${pin}
</svg>
<text x="24" y="${H + TOP + 26}">Red squares fit the clocks almost as well as the best spot. ${WARNING}</text>
</svg>
`;
}
