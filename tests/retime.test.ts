import { describe, expect, it } from "vitest";
import { follow, moved, Newest } from "../src/components/retime";
import { locate } from "../src/engine/locate";
import { spotOf } from "../src/engine/grid";
import { CELLS, type Settings } from "../src/engine/types";
import set from "../public/data/settings.json";
import { kmBetween } from "../src/engine/grid";

const settings = set as Settings;
/** A flat sea without land, where a wave covers 700 km an hour. */
const from = (lat: number, lon: number) => Float32Array.from({ length: CELLS }, (_, s) => kmBetween({ lat, lon }, spotOf(s)) / 700);
const at = { lat: 0.25, lon: 0.25 }, places = [[20, 0], [-15, 18], [5, -25], [-22, -12], [12, 21]] as const;
const clocks = places.map(([a, b]) => ({ hours: 5 + kmBetween({ lat: a, lon: b }, at) / 700, trip: from(a, b) }));

describe("one clock moved", () => {
  it("not moved at all, it is the engine's own answer", () => { const a = moved(clocks, 1, 0, settings); expect(a.found).toEqual(locate(clocks, settings)); expect(kmBetween(a.found!.pin, at)).toBeLessThan(60); expect(a.strength).toHaveLength(a.found!.patch.length); });
  it("moved, it is the engine's answer for that clock, and the other clocks and the given ones stay", () => {
    const was = clocks.map((c) => c.hours), a = moved(clocks, 2, -90, settings); expect(a.found).toEqual(locate(clocks.map((c, i) => (i === 2 ? { ...c, hours: c.hours - 1.5 } : c)), settings));
    expect(a.found!.cost).toBeGreaterThan(locate(clocks, settings)!.cost); expect(clocks.map((c) => c.hours)).toEqual(was); });
});
describe("only the newest request counts", () => {
  it("sends one at a time and skips the ones in between", () => { const sent: number[] = [], n = new Newest<number>((x) => sent.push(x)); [1, 2, 3, 4].forEach((x) => n.ask(x)); expect(sent).toEqual([1]); n.came(); expect(sent).toEqual([1, 4]); n.came(); expect(sent).toEqual([1, 4]); n.ask(5); expect(sent).toEqual([1, 4, 5]); });
  it("forgets what was waiting when the clock is let go", () => { const sent: number[] = [], n = new Newest<number>((x) => sent.push(x)); n.ask(1); n.ask(2); n.forget(); n.came(); expect(sent).toEqual([1]); n.ask(3); expect(sent).toEqual([1, 3]); });
});
it("the pin slides the short way round and stops on the spot", () => { const p = { lat: 0, lon: 179 }; follow(p, { lat: 0, lon: -179 }, .05); expect(p.lon).toBeGreaterThan(179); let n = 0; while (follow(p, { lat: 0, lon: -179 }, 1 / 60)) n++; expect(n).toBeLessThan(60); expect(p.lon).toBe(-179); });
