import { describe, expect, it } from "vitest";
import { locate } from "../src/engine/locate";
import { buildSea } from "../src/engine/travelTime";
import { COLS, ROWS } from "../src/engine/types";
import { glowMap, strengths } from "../src/components/glow";
import { hillySea, testSettings } from "./helpers/seas";
import { HIDDEN, readings, RING } from "./helpers/readings";

const sea = buildSea(hillySea());
const near = (s: number) => [-1, 0, 1].flatMap((r) => [-1, 0, 1].map((c) => s + r * COLS + c));

describe("the light on the places that fit", () => {
  for (const [rule, set] of [["even", testSettings], ["weighted", { ...testSettings, rule: "weighted" as const, a: 1, b: .02 }]] as const) it(`is brightest on the engine's own best square and never outside 0 to 1 (${rule} rule)`, () => {
    const clocks = readings(sea, HIDDEN, RING, [4, -7, 2, 9, -3, 6, -5, 1]), f = locate(clocks, set)!, s = strengths(f.patch, clocks, f.cost, set);
    expect(s.length).toBe(f.patch.length);
    expect(s[f.patch.indexOf(f.square)]!).toBeCloseTo(1, 4);
    // Every square the engine chose is within its limit, so if my sum were different from the engine's some would fall off the end.
    expect(Math.max(...s)).toBeLessThanOrEqual(1); expect(Math.min(...s)).toBeGreaterThanOrEqual(0);
    const pushed = strengths(f.patch, clocks.map((c) => ({ ...c, hours: c.hours + 5 })), f.cost, set); pushed.forEach((x, i) => expect(x).toBeCloseTo(s[i]!, 3));
  });
  it("covers every square the engine chose, and nothing further than its soft edge", () => {
    const patch = Int32Array.from([200 * COLS + 300, 200 * COLS + 301, 201 * COLS + 300, 90 * COLS]), map = glowMap(patch, Float32Array.from([1, .5, .2, .9]));
    for (const s of patch) { expect(map[s * 2]!).toBeGreaterThan(150); expect(map[s * 2 + 1]!).toBeGreaterThan(0); }
    const close = new Set([...patch].flatMap((s) => near(s).flatMap(near).flatMap(near)));
    for (let i = 0; i < COLS * ROWS; i++) if (map[i * 2]! > 0 && !close.has(i) && i % COLS < COLS - 4) throw new Error(`light at square ${i}, far from every square that fits`);
  });
  it("is dark with no squares, and even with no strengths", () => {
    expect(glowMap(null).every((x) => x === 0)).toBe(true);
    const all = glowMap(Int32Array.from([200 * COLS + 300, 200 * COLS + 301])); expect(all[(200 * COLS + 300) * 2 + 1]!).toBe(all[(200 * COLS + 301) * 2 + 1]!);
  });
});
