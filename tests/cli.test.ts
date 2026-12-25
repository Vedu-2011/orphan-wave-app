import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { find } from "../cli/find";
import { AskMidnight, geojson, readCsv, svg } from "../cli/lib";
import { clock } from "../cli/solve";
import { kmBetween, spotOf } from "../src/engine/grid";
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
    const page = report(r, r.depth, "old\rMac\r\nlines", "1946-04-01", new Date(NOW));
    expect(page).toContain("old\nMac\nlines");
    expect(page).toContain("<h1>Can’t tell where the wave started</h1>"); expect(page).toContain("which is not an answer"); expect(page).not.toContain("translate(");
    expect(geojson([{ gauge: "Hilo", lat: 19.7, lon: 204.9, hours: 1 }], r.found)).toContain("[-155.1,19.7]");
  }, 60_000);
  it("when many places fit, says how far most of them are from the best spot, not from each other", async () => {
    const e = events.find((x) => x.id === 1727)!, r = await find(HEAD + e.gauges.map((g, i) => `G${i},${g.lat},${g.lon},${g.minutes}`).join("\n"), NOW), { pin, patch, patchKm, why } = r.found;
    expect(why).toBe("wide-patch");
    expect(r.text).toContain(`Many places fit these clocks almost equally well, most of them within ${Math.round(patchKm).toLocaleString("en-US")} km of the best spot.`); expect(r.text).not.toContain("apart");
    const spots = [...patch].map(spotOf), near = spots.filter((s) => kmBetween(pin, s) <= patchKm + 0.1).length;
    expect(near / spots.length).toBeGreaterThanOrEqual(0.9); expect(near).toBeLessThan(spots.length);
    const far = spots.reduce((a, s) => (kmBetween(pin, s) > kmBetween(pin, a) ? s : a)); // two of the places are farther apart than the number
    expect(Math.max(...spots.map((s) => kmBetween(far, s)))).toBeGreaterThan(patchKm);
  }, 60_000);
  it("gives no spot at all for one gauge", async () => { await expect(find(`${HEAD}${ok}174`, NOW)).rejects.toThrow(/Can’t tell from one gauge.*at least 4/); }, 60_000);
  it("names a gauge that is nowhere near the sea", async () => { await expect(find(`${HEAD}Denver,39.7,-105,5`, NOW)).rejects.toThrow(/Denver .* more than 60 km from any sea/); }, 60_000);
});

describe("clock times that may pass midnight", () => {
  // NOAA event 2158, Chile 1985, as a clock that starts at 9:00. Read as one day it gives a confident pin 8,872 km off.
  const wave = events.find((e) => e.id === 2158)!;
  const typed = (add: number, wrap: boolean) => HEAD + wave.gauges.map((g, i) => {
    const m = g.minutes + add, h = Math.floor(m / 60) % (wrap ? 24 : Infinity);
    return `G${i},${g.lat},${g.lon},${h}:${String(m % 60).padStart(2, "0")}`;
  }).join("\n");
  it("asks before it gives a spot, and says how to answer", async () => {
    expect(typed(540, true)).toContain(",0:50"); expect(typed(540, true)).not.toContain(",24:50");
    await expect(find(typed(540, true), NOW)).rejects.toThrow(/run past midnight into the next day\?.*0:10 the next day.*24:10/);
    await expect(find(typed(540, true), NOW)).rejects.toBeInstanceOf(AskMidnight);
  }, 60_000);
  it("asks about a list that is only half fixed, and names the times still under 24:00, earliest first", async () => {
    // Read without asking, this list ends with a best spot 11,203 km off.
    const half = typed(540, true).replace(",0:50", ",24:50"); expect(half).toContain(",24:50"); expect(half).toContain(",6:45");
    await expect(find(half, NOW)).rejects.toThrow(/6:45.*and \d+ later.*first day.*thousands of kilometres/);
    await expect(find(half, NOW)).rejects.toBeInstanceOf(AskMidnight);
  }, 60_000);
  it("gives the right pin when the hours keep counting, once told the rest are the first day", async () => {
    await expect(find(typed(540, false), NOW)).rejects.toBeInstanceOf(AskMidnight); // nothing in it shows that every late time was fixed
    const r = await find(typed(540, false), NOW, undefined, true);
    expect(r.found.answered).toBe(true); expect(kmBetween(r.found.pin, wave.source)).toBeLessThan(50);
    expect(r.text).toContain("Hour times under 24:00 were taken as the first day."); expect(r.text).not.toContain("midnight");
  }, 60_000);
  it("takes \"all one day\" for an answer, and says so beside the spot", async () => {
    const text = readFileSync("examples/bismarck-2002.csv", "utf8").trim().split("\n").map((l, i) => { const c = l.split(","), m = Number(c.pop()); return i ? [...c, `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`].join(",") : l; }).join("\n");
    const plain = await find(readFileSync("examples/bismarck-2002.csv", "utf8"), NOW), r = await find(text, NOW, undefined, true);
    expect(r.found.square).toBe(plain.found.square); expect(r.text).toContain("Every time was taken as the same day, with none past midnight."); expect(plain.text).not.toContain("midnight");
  }, 60_000);
  it.each([
    ["23:50", "0:10", true], ["2:54", "4:34", true], ["09:03", "00:50", true], ["23:59", "174", true], ["2:54", "1439", true], // a clock, or could be one
    ["23:50", "24:10", true], ["2:54", "26:30", true], ["2:54", "1440", true], // one is counted on, but the other may have been missed
    ["24:10", "26:30", false], ["174", "26:30", false], ["174", "274", false], ["1430", "10", false], // counted on, or plain minutes
    ["1946-04-01T23:50Z", "1946-04-02T00:10Z", false],
  ])("%s and %s: could be past midnight is %s", (a, b, asks) => expect(readCsv(`${HEAD}A,10,20,${a}\nB,30,40,${b}`, NOW).firstDay.length > 0).toBe(asks));
});

describe("the command", () => {
  const go = (...a: string[]) => run("npx", ["tsx", "cli/find.ts", ...a]).then((r) => ({ code: 0, out: r.stdout, err: r.stderr }), (e: { code: number; stdout: string; stderr: string }) => ({ code: e.code, out: e.stdout, err: e.stderr }));
  it("fails with one plain line and never writes over the CSV", async () => {
    const csv = join(dir, "g.geojson"); writeFileSync(csv, HEAD);
    const night = join(dir, "night.csv"), four = HEAD + ["19.7,-155.1,23:50", "21.3,-157.9,0:10", "57.05,-135.34,3:00", "-4.58,-81.28,9:00"].map((l, i) => `G${i},${l}`).join("\n"); writeFileSync(night, four);
    const [none, same, kind, empty, help, ask] = await Promise.all([go("nope.csv"), go(csv, csv), go(csv, "map.png"), go(csv, join(dir, "m.svg")), go("--help"), go(night, join(dir, "n.svg"))]);
    expect(ask.code).toBe(1); expect(ask.err).toMatch(/past midnight.*npm run find -- .*night\.csv .*n\.svg --times-ok/s); expect(existsSync(join(dir, "n.svg"))).toBe(false); expect(help.out).toMatch(/24:10[^]*--times-ok/);
    expect([none, same, kind, empty].map((r) => r.code)).toEqual([1, 1, 1, 1]);
    expect(none.err).toBe('I can\'t open "nope.csv". Check the name and the folder.\n');
    expect(same.err).toContain("write over"); expect(kind.err).toContain(".svg or .geojson"); expect(empty.err).toContain("no gauges");
    expect(readFileSync(csv, "utf8")).toBe(HEAD); expect(help.out).toContain("gauge,latitude,longitude,time");
  }, 60_000);
});
