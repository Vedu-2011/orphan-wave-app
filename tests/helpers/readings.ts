import { squareAt } from "../../src/engine/grid";
import { buildSea, tripTimes, type Sea } from "../../src/engine/travelTime";
import type { Reading, Spot } from "../../src/engine/types";

/** Trip maps are worked out once per sea and square, then shared by the tests in a file. */
const kept = new WeakMap<Sea, Map<number, Float32Array>>();
export function from(sea: Sea, s: Spot) {
  const sq = squareAt(s.lat, s.lon), maps = kept.get(sea) ?? new Map<number, Float32Array>();
  kept.set(sea, maps);
  if (!maps.has(sq)) maps.set(sq, tripTimes(sea, sq));
  return maps.get(sq)!;
}
/** Gauge readings for a hidden source. off = minutes each clock is wrong. */
export function readings(sea: Sea, source: Spot, gauges: Spot[], off: number[] = [], shift = 0): Reading[] {
  const sq = squareAt(source.lat, source.lon);
  return gauges.map((g, i) => { const trip = from(sea, g); return { trip, hours: trip[sq]! + (off[i] ?? 0) / 60 + shift }; });
}
export const RING: Spot[] = [
  { lat: 45, lon: -160 }, { lat: 20, lon: -125 }, { lat: -20, lon: -130 }, { lat: -35, lon: -170 },
  { lat: -10, lon: 160 }, { lat: 25, lon: 150 }, { lat: 40, lon: 165 }, { lat: 5, lon: -110 },
];
export const HIDDEN: Spot = { lat: 5.25, lon: -160.25 };

/** Highest latitude (either half) the great circle between two spots reaches. */
export function topOfPath(a: Spot, b: Spot) {
  const v = (p: Spot) => { const la = p.lat * Math.PI / 180, lo = p.lon * Math.PI / 180; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)] as const; };
  const A = v(a), B = v(b); let top = 0;
  for (let i = 0; i <= 40; i++) {
    const w = i / 40, x = A[0] * (1 - w) + B[0] * w, y = A[1] * (1 - w) + B[1] * w, z = A[2] * (1 - w) + B[2] * w;
    top = Math.max(top, Math.abs(Math.asin(z / Math.hypot(x, y, z)) * 180 / Math.PI));
  }
  return top;
}
