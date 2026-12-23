import { beforeAll, describe, expect, it } from "vitest";
import { kmBetween, spotOf, squareAt } from "../src/engine/grid";
import { waveSpeedKmh, waveSpeedMs } from "../src/engine/speed";
import { buildSea, tripTimes, type Sea } from "../src/engine/travelTime";
import { COLS, ROWS } from "../src/engine/types";
import { flatSea, hillySea } from "./helpers/seas";
import { from, HIDDEN, RING, topOfPath } from "./helpers/readings";

let flat: Sea, hilly: Sea;
beforeAll(() => { flat = buildSea(flatSea()); hilly = buildSea(hillySea()); });

describe("plan tests 1 to 4: speed and trip times", () => {
  it("1. speed at 4,000 m is 198 m/s", () => {
    expect(Math.abs(waveSpeedMs(4000) - 198)).toBeLessThan(0.5);
    expect(waveSpeedKmh(4000)).toBeCloseTo(waveSpeedMs(4000) * 3.6, 6);
  });

  it("2. flat sea: trip time is great-circle distance / speed, within 2% in every direction", () => {
    const v = waveSpeedKmh(4000);
    let worst = 0, checked = 0;
    for (const start of [{ lat: 0.25, lon: 0.25 }, { lat: 25.25, lon: 179.75 }, { lat: -40.25, lon: -100.25 }]) {
      const t = from(flat, start);
      for (let r = 0; r < ROWS; r += 3) for (let c = 0; c < COLS; c += 3) {
        const p = spotOf(r * COLS + c), km = kmBetween(start, p);
        // Past 60 degrees the shortest way can run over the pole, which the map does not have.
        if (km < 400 || km > 9000 || Math.abs(p.lat) > 60 || topOfPath(start, p) > 70) continue;
        worst = Math.max(worst, Math.abs(t[r * COLS + c]! / (km / v) - 1)); checked++;
      }
    }
    expect(checked).toBeGreaterThan(5000);
    expect(worst).toBeLessThan(0.02);
  });

  it("3. land forces the long way round, and the map joins up at 180 degrees", () => {
    const d = flatSea();
    const wall = squareAt(0, 20.25) % COLS;
    for (let r = squareAt(-40, 0) / COLS | 0; r <= (squareAt(40, 0) / COLS | 0); r++) d[r * COLS + wall] = 0;
    const a = { lat: 0.25, lon: 10.25 }, b = { lat: 0.25, lon: 30.25 }, open = from(flat, a), shut = from(buildSea(d), a);
    expect(shut[squareAt(b.lat, b.lon)]!).toBeGreaterThan(3 * open[squareAt(b.lat, b.lon)]!);
    expect(shut[squareAt(0.25, 20.25)]).toBe(Infinity);
    const east = { lat: 0.25, lon: 179.25 }, west = { lat: 0.25, lon: -179.25 };
    expect(from(flat, east)[squareAt(west.lat, west.lon)]! * waveSpeedKmh(4000)).toBeCloseTo(kmBetween(east, west), 0);
  });

  it("3b. a wave cannot squeeze between two land squares that touch at a corner, or jump a one-square wall", () => {
    const d = flatSea();
    for (let r = 0; r < ROWS; r++) { d[r * COLS + 100 + (r % 2)] = 0; d[r * COLS + 400] = 0; }
    const t = tripTimes(buildSea(d), 150 * COLS + 200);
    expect(t[150 * COLS + 398]).toBeLessThan(Infinity);
    expect(t[150 * COLS + 402]).toBe(Infinity);
    expect(t[150 * COLS + 98]).toBe(Infinity);
  });

  it("4. there and back take the same time", () => {
    const pts = [HIDDEN, ...RING.slice(0, 4)], maps = pts.map((p) => from(hilly, p));
    for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) {
      const ab = maps[i]![squareAt(pts[j]!.lat, pts[j]!.lon)]!, ba = maps[j]![squareAt(pts[i]!.lat, pts[i]!.lon)]!;
      expect(Math.abs(ab - ba)).toBeLessThan(1 / 3600);
    }
  });
});
