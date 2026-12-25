import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { find } from "../cli/find";
import { APART, area, ORPHANS } from "../src/data/orphans";
import counts from "../orphans/counts.json";
import from from "../orphans/from-noaa-spot.json";

const csv = (n: string) => readFileSync(`orphans/${n}.csv`, "utf8").trim().split(/\r?\n/).slice(1);
const late = (id: number, gauge: string) => [...ORPHANS, APART].find((o) => o.event_id === id)!.gauges.find((g) => g.gauge.startsWith(gauge))!.late_min;
describe("the waves with no sure start", () => {
  // The numbers were made in Python. This is the site's own solver, so the page and the "Run these clocks" links have to agree.
  for (const o of [...ORPHANS, APART]) it(`${o.name}: the site's solver gives the same answer`, async () => {
    const { found } = await find(readFileSync(`orphans/examples/${o.event_id}.csv`, "utf8"), undefined, undefined, true);
    expect(found.answered).toBe(o.answered); expect(found.pin).toEqual({ lat: o.lat, lon: o.lon });
    expect(found.patch).toHaveLength(o.patch_squares); expect(Math.abs(found.patchKm - o.patch_km)).toBeLessThan(1); expect(Math.abs(found.disagreeMin - o.disagree_min)).toBeLessThan(.2);
  }, 120_000);
  it("counts five waves and two pins, and keeps 1956 apart", () => { expect(ORPHANS).toHaveLength(5); expect(ORPHANS.filter((o) => o.answered).map((o) => o.event_id)).toEqual([2129, 6008]); expect(APART.event_id).toBe(1856); });
  it("the results file tells the same counts as NOAA's list, split by why each wave is there", () => {
    expect(counts.no_place_or_cause + counts.only_unsure_it_was_a_tsunami).toBe(counts.listed);
    const r = readFileSync("orphans/RESULTS.md", "utf8"), n = (x: number) => x.toLocaleString("en-US");
    for (const x of [`${n(counts.all)} tsunamis`, `picked ${n(counts.listed)}`, `For ${counts.no_place_or_cause}, NOAA`, `other ${counts.only_unsure_it_was_a_tsunami}, it`, `Only ${counts.with_a_gauge_clock} of`, "**missed**, 238 km"]) expect(r).toContain(x);
  });
  it("the hand-written numbers are true", () => {
    const moves = ORPHANS[0]!.leave_one_out.filter((x) => x.moves_km); expect(moves.map((x) => x.moves_km)).toEqual([368, 368]); expect(moves.map((x) => x.without.split(" ")[0])).toEqual(["SIMONSTOWN", "SALDANHA"]);
    expect(late(5483, "BALTIMORE")).toBe(-683); expect(late(2129, "MOSSEL")).toBe(-104); expect(late(2129, "EAST LONDON")).toBe(92); expect(ORPHANS[0]!.noaa_km).toBe(238);
    expect(Math.max(...ORPHANS.map((o) => o.disagree_min))).toBe(ORPHANS.find((o) => o.event_id === 5988)!.disagree_min);
    expect(area(79392288)).toBe("79 million km²"); expect(area(1525801)).toBe("1.5 million km²"); expect(area(22980)).toBe("22,980 km²");
  });
  it("1981: four gauges agree on when it left, two are about 2.5 hours later, three share 14:35", () => {
    const m = from.gauges.map((g) => { const [h, x] = g.left.split(":").map(Number); return h! * 60 + x!; }), west = m.slice(0, 4), start = 7 * 60 + 10;
    expect(Math.max(...west) - Math.min(...west)).toBeLessThanOrEqual(31); for (const e of m.slice(4, 6)) { expect(e - Math.max(...west)).toBeGreaterThan(145); expect(e - Math.min(...west)).toBeLessThan(180); }
    expect(from.gauges.filter((g) => g.clock === "14:35")).toHaveLength(3); expect(Math.min(...m) - start).toBeGreaterThan(120); expect(from.noaa_start).toBe("7:10");
  });
  it("the pasted lists hold the same gauges and gaps as NOAA's rows", () => {
    const rows = csv("clocks").map((l) => l.match(/("[^"]*"|[^,]*)(,|$)/g)!.map((x) => x.replace(/,$/, "")));
    for (const o of [...ORPHANS, APART]) { const used = rows.filter((r) => Number(r[0]) === o.event_id && r[13] === "1"); expect(used).toHaveLength(o.used); const t0 = Math.min(...used.map((r) => Number(r[8])));
      expect(csv(`examples/${o.event_id}`).map((l) => Number(l.split(",").at(-1))).sort((a, b) => a - b)).toEqual(used.map((r) => Number(r[8]) - t0).sort((a, b) => a - b)); }
  });
});
