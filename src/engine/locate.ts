import { patchRadius, whyNot } from "./confidence";
import { spotOf } from "./grid";
import { CELLS, type Found, type Reading, type Settings } from "./types";

/**
 * Try every sea square as the start. Each gauge then says when the wave left: its clock minus the trip time.
 * At the true start all gauges say the same time. The pin is the square where they disagree least.
 * Same maths as scripts/locate.py in lane os2, which makes the published score.
 */
export function locate(readings: Reading[], set: Settings): Found | null {
  const n = readings.length;
  if (n === 0) return null;
  const cost = new Float64Array(CELLS).fill(Infinity), q = new Float64Array(n), w = new Float64Array(n);
  let best = -1, low = Infinity;
  squares: for (let s = 0; s < CELLS; s++) {
    for (let i = 0; i < n; i++) if (readings[i]!.trip[s] === Infinity) continue squares;
    const c = Math.round(disagreement(readings, s, set, q, w).cost * 1e6) / 1e6;
    cost[s] = c;
    if (c < low) { low = c; best = s; }
  }
  if (best < 0) return null;
  const near: number[] = [];
  for (let s = 0; s < CELLS; s++) if (cost[s]! <= low + set.delta) near.push(s);
  const patch = Int32Array.from(near), patchKm = patchRadius(best, patch);
  const startHours = disagreement(readings, best, set, q, w).start;
  // Disagreement shown to people: the plain average distance from the plain middle start time.
  const starts = readings.map((r) => r.hours - r.trip[best]!), mid = middle(starts);
  const disagreeMin = Math.round((starts.reduce((a, x) => a + Math.abs(x - mid), 0) / n) * 600) / 10;
  const why = whyNot(n, patchKm, disagreeMin, set);
  return { square: best, pin: spotOf(best), cost: low, startHours, disagreeMin, patch, patchKm, answered: why === null, why };
}

function middle(x: number[]) {
  const s = [...x].sort((a, b) => a - b), h = s.length >> 1;
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
}

/** q and w are scratch space, kept sorted by implied start time. */
function disagreement(readings: Reading[], s: number, set: Settings, q: Float64Array, w: Float64Array) {
  const n = readings.length, weighted = set.rule === "weighted", a = set.a ?? 1, b = set.b ?? 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const r = readings[i]!, trip = r.trip[s]!, x = r.hours - trip, wt = weighted ? 1 / (a + b * trip) : 1;
    let j = i;
    while (j > 0 && q[j - 1]! > x) { q[j] = q[j - 1]!; w[j] = w[j - 1]!; j--; }
    q[j] = x; w[j] = wt; total += wt;
  }
  let start: number;
  if (weighted) {
    let run = 0, i = 0;
    for (; i < n - 1; i++) { run += w[i]!; if (run >= total / 2 - 1e-12) break; }
    start = q[i]!;
  } else start = n % 2 ? q[n >> 1]! : (q[(n >> 1) - 1]! + q[n >> 1]!) / 2;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(q[i]! - start) * w[i]!;
  return { cost: sum / total, start };
}
