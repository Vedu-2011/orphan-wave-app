import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { find } from "../cli/find";
import { geojson, readCsv, svg } from "../cli/lib";
import { clock } from "../cli/solve";
import { kmBetween } from "../src/engine/grid";
import { OPENER, SECOND } from "../src/components/words";
import { report } from "../src/own/report";
import { events } from "./helpers/real";

const NOW = Date.UTC(2026, 11, 23), HEAD = "gauge,latitude,longitude,time\n", ok = "Sitka,57.05,-135.34,";
const read = (body: string) => readCsv(HEAD + body, NOW).rows;
const dir = mkdtempSync(join(tmpdir(), "orphan-wave-")), run = promisify(execFile);
afterAll(() => rmSync(dir, { recursive: true }));

describe("the CSV", () => {
  it("takes minutes, hours and minutes, or UTC dates", () => {
    expect(read(`${ok}174`)[0]).toEqual({ gauge: "Sitka", lat: 57.05, lon: -135.34, hours: 2.9 });
    expect(read(`${ok}26:30`)[0]!.hours).toBe(26.5);
    const dated = readCsv(`${HEAD}${ok}1946-04-01T15:23Z\nB,1,2,1946-04-01 16:53Z`, NOW);
    expect(dated.rows.map((r) => r.hours)).toEqual([0, 1.5]);
    expect(new Date(dated.zero!).toISOString()).toBe("1946-04-01T15:23:00.000Z");
  });
  it("copes with quotes, Windows line ends, blank lines, a byte mark and columns in any order", () => {
    const { rows } = readCsv('\uFEFFTime,Lon,Lat,Place\r\n\r\n174,-135.3,57,"Sitka, ""AK"""\r\n', NOW);
    expect(rows).toEqual([{ gauge: 'Sitka, "AK"', lat: 57, lon: -135.3, hours: 2.9 }]);
  });
  it.each([
    ["", /empty/], ["a,b,c\n1,2,3", /"gauge" column/], [HEAD, /no gauges/], [`${HEAD}A,91,0,5`, /Line 2 \(A\): latitude "91"/], [`${HEAD}A,,0,5`, /latitude ""/],
    [`${HEAD}A,1,x,5`, /longitude "x"/], [`${HEAD}A,1,2,soon`, /can't read the time "soon"/], [`${HEAD}A,1,2`, /can't read the time ""/], [`${HEAD}A,1,2,3:75`, /3:75/],
    [`${HEAD}A,1,2,1946-02-30T10:00Z`, /can't read the time/], [`${HEAD}A,1,2,1946-04-01T10:00`, /can't read the time/], [`${HEAD}A,1,2,5\n\nB,1,2,1946-04-01T10:00Z`, /Line 4 \(B\): some times are dates/],
    [`${HEAD}"A,1,2,5`, /never closed/], [HEAD + "A,1,2,5\n".repeat(201), /most I take is 200/],
    [`${HEAD}A,1,190,5\nB,3,4,6\nC,1,-170,9`, /Lines 2 and 4 \(C\) are the same place/],
  ])("explains a bad file in plain words: %j", (csv, says) => expect(() => readCsv(csv, NOW)).toThrow(says));
  it("takes a table pasted from a spreadsheet, and a printed minus sign", () => {
    for (const c of ["\t", ";"]) expect(readCsv(`gauge,latitude,longitude,time\nSitka,57.05,\u2212135.34,174`.replaceAll(",", c), NOW).rows).toEqual([{ gauge: "Sitka", lat: 57.05, lon: -135.34, hours: 2.9 }]);
  });
  it("shows every UTC time exactly as it was given", () => {
    const rows = Array.from({ length: 180 }, (_, i) => new Date(Date.UTC(1995, 8, 21, 20, 20) + i * 7 * 6e4).toISOString().slice(0, 16) + "Z");
    const r = readCsv(HEAD + rows.map((t, i) => `G${i},${i / 4},${i / 4},${t}`).join("\n"), NOW);
    expect(r.rows.map((x) => clock(x.hours, r.zero))).toEqual(rows.map((t) => t.replace("T", " ").replace("Z", " UTC")));
  });
  it("reads old Mac line ends too", () => expect(readCsv(`${HEAD}${ok}174\nB,1,2,5`.replaceAll("\n", "\r"), NOW).rows).toHaveLength(2));
  it("refuses a wave that is happening now or has not happened yet", () => {
    for (const t of ["2026-12-22T10:00Z", "2027-01-05T10:00Z"]) expect(() => read(`${ok}${t}`)).toThrow(/past waves only.*official warnings/);
  });
});

describe("the answer", () => {
  it("gives the published pin for the 1946 wave, and draws it", async () => {
    const wave = events.find((e) => e.id === SECOND)!, r = await find(readFileSync("examples/alaska-1946.csv", "utf8"), NOW);
    expect(r.rows.map((x) => Math.round(x.hours * 60))).toEqual(wave.gauges.map((g) => g.minutes));
    expect(kmBetween(r.found.pin, wave.result.pin)).toBeLessThan(1);
    expect(r.found.answered).toBe(true);
    expect(r.found.patchKm).toBeCloseTo(wave.result.patchKm, 0);
    expect(r.text).toContain("official warnings");
    // Both numbers are quoted on /misses.
    expect(r.depth[r.found.square]).toBe(85); expect(Math.round(r.found.startHours * 60)).toBe(-175);
    const map = svg(r.depth, [{ ...r.rows[0]!, gauge: "<b>&" }, ...r.rows.slice(1)], r.found, r.title);
    expect(map).toContain("&lt;b&gt;&amp;"); expect(map).not.toContain("<b>"); expect(map).not.toMatch(/NaN|undefined|Infinity/);
    expect(map.match(/<circle/g)).toHaveLength(12); expect(map).toContain("official warnings");
    const geo = JSON.parse(geojson(r.rows, r.found)) as { features: { geometry: { coordinates: number[][] }; properties: { what: string } }[] };
    expect(geo.features).toHaveLength(14); expect(geo.features[0]!.geometry.coordinates).toHaveLength(r.found.patch.length); expect(geo.features[1]!.properties.what).toBe("pin");
    // The report a visitor saves from /own.
    const page = report(r, r.depth, "<script>x</script>", "1946-04-01", new Date(NOW));
    expect(r.off).toHaveLength(12); expect(r.off.some((n) => n === 0)).toBe(true); // the middle gauge sets the start
    for (const part of [r.title, "not a warning tool", "official warnings", "SITKA, AK", "minute 174", "as typed in by the person who made this: 1946-04-01", "2026-12-23", "How far to trust it", "<svg"]) expect(page).toContain(part);
    expect(page).not.toContain("<script>"); expect(page).not.toMatch(/NaN|undefined|Infinity|https?:\/\/(?!www\.w3\.org)/);
  }, 120_000);
  it("gives the published pin for the opening wave, and answers", async () => {
    const wave = events.find((e) => e.id === OPENER)!, r = await find(readFileSync("examples/bismarck-2002.csv", "utf8"), NOW);
    expect(r.rows.map((x) => Math.round(x.hours * 60))).toEqual(wave.gauges.map((g) => g.minutes));
    expect(kmBetween(r.found.pin, wave.result.pin)).toBeLessThan(1); expect(r.found.answered).toBe(true);
    expect(Math.round(kmBetween(r.found.pin, wave.source))).toBe(90);
  }, 60_000);
  it("says \"Can't tell\" with too few gauges, and draws no pin", async () => {
    const r = await find(`${HEAD}${ok}174\nHonolulu,21.3,-157.9,274`, NOW);
    expect(r.text).toMatch(/^Can’t tell.*\nI need at least 4 gauges and you gave 2/);
    expect(svg(r.depth, r.rows, r.found, r.title)).not.toContain('translate(');
    expect(geojson(r.rows, r.found)).toContain("not an answer");
    const page = report(r, r.depth, "", "1946-04-01", new Date(NOW));
    expect(page).toContain("<h1>Can’t tell where the wave started</h1>"); expect(page).toContain("which is not an answer"); expect(page).not.toContain("translate(");
    expect(geojson([{ gauge: "Hilo", lat: 19.7, lon: 204.9, hours: 1 }], r.found)).toContain("[-155.1,19.7]");
  }, 60_000);
  it("gives no spot at all for one gauge", async () => { await expect(find(`${HEAD}${ok}174`, NOW)).rejects.toThrow(/Can’t tell from one gauge.*at least 4/); }, 60_000);
  it("names a gauge that is nowhere near the sea", async () => { await expect(find(`${HEAD}Denver,39.7,-105,5`, NOW)).rejects.toThrow(/Denver .* more than 60 km from any sea/); }, 60_000);
});

describe("the command", () => {
  const go = (...a: string[]) => run("npx", ["tsx", "cli/find.ts", ...a]).then((r) => ({ code: 0, out: r.stdout, err: r.stderr }), (e: { code: number; stdout: string; stderr: string }) => ({ code: e.code, out: e.stdout, err: e.stderr }));
  it("fails with one plain line and never writes over the CSV", async () => {
    const csv = join(dir, "g.geojson"); writeFileSync(csv, HEAD);
    const [none, same, kind, empty, help] = await Promise.all([go("nope.csv"), go(csv, csv), go(csv, "map.png"), go(csv, join(dir, "m.svg")), go("--help")]);
    expect([none, same, kind, empty].map((r) => r.code)).toEqual([1, 1, 1, 1]);
    expect(none.err).toBe('I can\'t open "nope.csv". Check the name and the folder.\n');
    expect(same.err).toContain("write over"); expect(kind.err).toContain(".svg or .geojson"); expect(empty.err).toContain("no gauges");
    expect(readFileSync(csv, "utf8")).toBe(HEAD); expect(help.out).toContain("gauge,latitude,longitude,time");
  }, 60_000);
});
