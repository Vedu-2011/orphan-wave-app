import { kmBetween } from "./grid";
import type { Spot } from "./types";

/** Repeatable random numbers, so the same seed gives the same clocks. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Bell-curve clock errors in minutes. Half of them are smaller than `typical`. */
export function clockErrors(n: number, typical: number, seed: number) {
  const next = seeded(seed), spread = typical / 0.6745;
  return Array.from({ length: n }, () => spread * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()));
}
/** The first gauge to see the wave, then each time the one farthest from those already picked, out of the earliest `pool`. */
export function pickGauges<T extends Spot & { hours: number }>(all: T[], want: number, pool: number): T[] {
  const left = all.filter((g) => Number.isFinite(g.hours)).sort((a, b) => a.hours - b.hours).slice(0, pool), out = left.splice(0, 1);
  while (out.length < want && left.length) {
    let best = 0, far = -1;
    left.forEach((g, i) => { const d = Math.min(...out.map((o) => kmBetween(o, g))); if (d > far) { far = d; best = i; } });
    out.push(...left.splice(best, 1));
  }
  return out;
}
