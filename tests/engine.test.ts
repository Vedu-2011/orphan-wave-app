import { beforeAll, describe, expect, it } from "vitest";
import { kmBetween, spotOf, squareAt } from "../src/engine/grid";
import { locate } from "../src/engine/locate";
import { waveSpeedKmh, waveSpeedMs } from "../src/engine/speed";
import { buildSea, tripTimes, type Sea } from "../src/engine/travelTime";
import { COLS, ROWS, type Reading, type Spot } from "../src/engine/types";
import { flatSea, hillySea, testSettings } from "./helpers/seas";

let flat: Sea, hilly: Sea;
beforeAll(() => { flat = buildSea(flatSea()); hilly = buildSea(hillySea()); });
const from = (sea: Sea, s: Spot) => tripTimes(sea, squareAt(s.lat, s.lon));
/** Gauge readings for a hidden source. off = minutes each clock is wrong. */
function readings(sea: Sea, source: Spot, gauges: Spot[], off: number[] = [], shift = 0): Reading[] {
  const sq = squareAt(source.lat, source.lon);
  return gauges.map((g, i) => { const trip = from(sea, g); return { trip, hours: trip[sq]! + (off[i] ?? 0) / 60 + shift }; });
}
const RING: Spot[] = [
  { lat: 45, lon: -160 }, { lat: 20, lon: -125 }, { lat: -20, lon: -130 }, { lat: -35, lon: -170 },
  { lat: -10, lon: 160 }, { lat: 25, lon: 150 }, { lat: 40, lon: 165 }, { lat: 5, lon: -110 },
];
const HIDDEN: Spot = { lat: 5.25, lon: -160.25 };

describe("the eight tests from the plan", () => {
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

  it("5. perfect clocks give back the hidden source within one square", () => {
    for (const s of [HIDDEN, { lat: 30.25, lon: 179.75 }, { lat: -15.25, lon: -150.75 }]) {
      const f = locate(readings(hilly, s, RING), testSettings)!, want = squareAt(s.lat, s.lon);
      expect(Math.abs((f.square / COLS | 0) - (want / COLS | 0))).toBeLessThanOrEqual(1);
      const dc = Math.abs(f.square % COLS - want % COLS);
      expect(Math.min(dc, COLS - dc)).toBeLessThanOrEqual(1);
      expect(f.answered).toBe(true);
      expect(Math.abs(f.startHours)).toBeLessThan(0.1);
    }
  });

  it("6. one clock wrong by 3 hours: close, or Can't tell, never a confident wrong pin", () => {
    for (let bad = 0; bad < RING.length; bad++) for (const by of [-180, 180]) {
      const f = locate(readings(hilly, HIDDEN, RING, RING.map((_, i) => (i === bad ? by : 0))), testSettings)!;
      if (f.answered) expect(kmBetween(f.pin, HIDDEN)).toBeLessThan(300);
    }
  });

  it("7. moving every clock by the same amount does not move the pin", () => {
    const off = [4, -7, 2, 9, -3, 6, -5, 1];
    const a = locate(readings(hilly, HIDDEN, RING, off), testSettings)!, b = locate(readings(hilly, HIDDEN, RING, off, 37.5), testSettings)!;
    expect(b.square).toBe(a.square);
    expect(b.patch.length).toBe(a.patch.length);
    expect(b.startHours - a.startHours).toBeCloseTo(37.5, 3);
  });

  it("8. two gauges, or gauges all in one line of sight, give Can't tell", () => {
    const two = locate(readings(hilly, HIDDEN, RING.slice(0, 2)), testSettings)!;
    expect(two.answered).toBe(false);
    expect(two.why).toBe("few-gauges");
    const line = [-100, -98, -96, -94, -92].map((lon) => ({ lat: 5.25, lon }));
    const l = locate(readings(hilly, HIDDEN, line), testSettings)!;
    expect(l.answered).toBe(false);
    expect(l.why).toBe("wide-patch");
  });
});

/** Highest latitude (either half) the great circle between two spots reaches. */
function topOfPath(a: Spot, b: Spot) {
  const v = (p: Spot) => { const la = p.lat * Math.PI / 180, lo = p.lon * Math.PI / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)] as const; };
  const A = v(a), B = v(b); let top = 0;
  for (let i = 0; i <= 40; i++) {
    const w = i / 40, x = A[0] * (1 - w) + B[0] * w, y = A[1] * (1 - w) + B[1] * w, z = A[2] * (1 - w) + B[2] * w;
    top = Math.max(top, Math.abs(Math.asin(z / Math.hypot(x, y, z)) * 180 / Math.PI));
  }
  return top;
}
