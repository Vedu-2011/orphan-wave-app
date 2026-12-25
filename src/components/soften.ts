import { COLS, ROWS } from "../engine/types";

const RAD = Math.PI / 180, WORLD_COLS = COLS, WORLD_ROWS = ROWS;
/**
 * A trip map made ready for drawing. The solver never sees this: it keeps its own numbers.
 * Squares no wave reaches take their neighbours' times, so a crest meets the coast cleanly (land hides them anyway).
 * Then each square leans a little toward its neighbours, so the front is a curve and not a staircase.
 * No square may move more than SLIP hours, and next to the start, where a wave's time runs to a point, none moves at all.
 */
export const SLIP = .05;
export function filled(trip: Float32Array, COLS = WORLD_COLS, ROWS = WORLD_ROWS, rough = false) {
  let a = Float32Array.from(trip); const top = a.length; let gaps: number[] = [];
  for (let i = 0; i < top; i++) if (!(a[i]! < 1e9)) gaps.push(i);
  for (let pass = 0; pass < 6 && gaps.length; pass++) {
    const left: number[] = [], at: number[] = [], value: number[] = [];
    for (const i of gaps) {
      const c = i % COLS, e = c + 1 < COLS ? i + 1 : i + 1 - COLS, w = c ? i - 1 : i - 1 + COLS; let s = 0, n = 0, x = a[e]!;
      if (x < 1e9) { s += x; n++; } x = a[w]!; if (x < 1e9) { s += x; n++; }
      if (i + COLS < top && (x = a[i + COLS]!) < 1e9) { s += x; n++; } if (i >= COLS && (x = a[i - COLS]!) < 1e9) { s += x; n++; }
      if (n) { at.push(i); value.push(s / n); } else left.push(i);
    }
    for (let k = 0; k < at.length; k++) a[at[k]!] = value[k]!;
    gaps = left;
  }
  for (const i of gaps) a[i] = 99;
  if (rough) return a;
  const own = a.slice(); let b = new Float32Array(top); // two seas on either side of a thin strip of land keep their own times: a big step is never smoothed
  for (const k of [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 2, 1, 1]) {
    for (let r = 0; r < ROWS; r++) for (let c = 0, i = r * COLS; c < COLS; c++, i++) {
      const v = a[i]!, e = a[c + k < COLS ? i + k : i + k - COLS]! - v, w = a[c >= k ? i - k : i - k + COLS]! - v, n = r + k < ROWS ? a[i + k * COLS]! - v : 0, s = r >= k ? a[i - k * COLS]! - v : 0;
      b[i] = v + .2 * ((e < .8 && e > -.8 ? e : 0) + (w < .8 && w > -.8 ? w : 0) + (n < .8 && n > -.8 ? n : 0) + (s < .8 && s > -.8 ? s : 0));
    }
    const was = a; a = b; b = was;
  }
  for (let i = 0; i < top; i++) { const v = own[i]!, most = SLIP * Math.min(1, v / 1.5), d = a[i]! - v; a[i] = v + (d > most ? most : d < -most ? -most : d); }
  return a;
}
const F = new Float32Array(1), U = new Uint32Array(F.buffer);
/** A number in the 16 bits a graphics chip likes. Anything too small to matter becomes 0. */
export function half(x: number) { F[0] = x; const u = U[0]! + 0x1000, e = ((u >> 23) & 255) - 112; return e <= 0 ? 0 : e > 30 ? ((u >>> 16) & 0x8000) | 0x7bff : ((u >>> 16) & 0x8000) | (e << 10) | ((u >> 13) & 1023); }
/** For the graphics chip: hours in two parts (a half float alone is five kilometres coarse), and how many hours a radian of sea takes. */
export function packed(trip: Float32Array, rough = false) {
  const a = filled(trip, COLS, ROWS, rough), out = new Uint16Array(a.length * 4), step = 2 * .5 * RAD;
  for (let r = 0; r < ROWS; r++) { const wide = step * Math.cos((-74.75 + r / 2) * RAD);
    for (let c = 0, i = r * COLS; c < COLS; c++, i++) {
      const v = a[i]!, e = (a[c + 1 < COLS ? i + 1 : i + 1 - COLS]! - a[c ? i - 1 : i - 1 + COLS]!) / wide, n = (a[r + 1 < ROWS ? i + COLS : i]! - a[r ? i - COLS : i]!) / step, big = Math.round(v * 8) / 8;
      out[i * 4] = half(big); out[i * 4 + 1] = half(v - big); out[i * 4 + 2] = half(Math.min(60, Math.sqrt(e * e + n * n))); } }
  return out;
}
