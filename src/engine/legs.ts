import { kmBetween, squareAt } from "./grid";
import { waveSpeedKmh } from "./speed";
import type { Spot } from "./types";

const RAD = Math.PI / 180;
/** The place a fraction `f` of the way along the shortest line over the globe from a to b. */
export function between(a: Spot, b: Spot, f: number): Spot {
  const v = (p: Spot) => [Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD), Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD)] as const;
  const x = v(a), y = v(b), d = kmBetween(a, b) / 6371, p = Math.sin((1 - f) * d) / Math.sin(d), q = Math.sin(f * d) / Math.sin(d);
  const at = (i: 0 | 1 | 2) => p * x[i] + q * y[i];
  return { lat: Math.atan2(at(2), Math.hypot(at(0), at(1))) / RAD, lon: Math.atan2(at(1), at(0)) / RAD };
}
/** Cuts a straight trip into equal legs with a mean depth each, rounded so a person can redo it on a calculator. */
export function handLegs(depth: ArrayLike<number>, from: Spot, to: Spot, legs: number) {
  const km = Math.round(kmBetween(from, to) / legs), points = 100;
  const rows = Array.from({ length: legs }, (_, l) => {
    let sum = 0;
    for (let i = 0; i < points; i++) { const p = between(from, to, (l + (i + 0.5) / points) / legs); sum += depth[squareAt(p.lat, p.lon)]!; }
    const mean = Math.round(sum / points / 10) * 10, kmh = Math.round(waveSpeedKmh(mean));
    return { km, depth: mean, kmh, minutes: Math.round((km / kmh) * 60) };
  });
  return { rows, minutes: rows.reduce((a, r) => a + r.minutes, 0) };
}
