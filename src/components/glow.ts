import { COLS, ROWS, type Settings } from "../engine/types";

/**
 * How bright each square of the "fits the clocks" area is, 0..1: 1 where the clocks agree best, 0 at the limit the engine uses.
 * Only for the picture. The same sum as disagreement() in engine/locate.ts, asked again for the squares the engine already chose.
 */
export function strengths(patch: Int32Array, clocks: { hours: number; trip: Float32Array }[], low: number, set: Settings): Float32Array {
  const out = new Float32Array(patch.length), n = clocks.length, a = set.a ?? 1, b = set.b ?? 0, even = set.rule !== "weighted";
  const q = new Float64Array(n), w = new Float64Array(n);
  for (let k = 0; k < patch.length; k++) {
    let total = 0;
    for (let i = 0; i < n; i++) {
      const c = clocks[i]!, trip = c.trip[patch[k]!]!, x = c.hours - trip, wt = even ? 1 : 1 / (a + b * trip); let j = i;
      while (j > 0 && q[j - 1]! > x) { q[j] = q[j - 1]!; w[j] = w[j - 1]!; j--; }
      q[j] = x; w[j] = wt; total += wt;
    }
    let start: number;
    if (even) start = n % 2 ? q[n >> 1]! : (q[(n >> 1) - 1]! + q[n >> 1]!) / 2;
    else { let run = 0, i = 0; for (; i < n - 1; i++) { run += w[i]!; if (run >= total / 2 - 1e-12) break; } start = q[i]!; }
    let sum = 0; for (let i = 0; i < n; i++) sum += Math.abs(q[i]! - start) * w[i]!;
    out[k] = Math.max(0, Math.min(1, 1 - (sum / total - low) / set.delta));
  }
  return out;
}

/** One round of 1-2-1 blur, there and down. The map is a loop from west to east. */
function blur(a: Float32Array, rounds: number) {
  const b = new Float32Array(a.length);
  for (let pass = 0; pass < rounds; pass++) {
    for (let i = 0; i < a.length; i++) { const c = i % COLS; b[i] = (a[c ? i - 1 : i - 1 + COLS]! + 2 * a[i]! + a[c + 1 < COLS ? i + 1 : i + 1 - COLS]!) / 4; }
    for (let i = 0; i < a.length; i++) a[i] = ((b[i - COLS] ?? b[i]!) + 2 * b[i]! + (b[i + COLS] ?? b[i]!)) / 4;
  }
  return a;
}
/**
 * The area as a map, two numbers a square: where it is (its corners rounded), and how bright it is there.
 * A lone square or a thin strip keeps enough to stay in sight. Without strengths the light is even.
 */
export function glowMap(patch: Int32Array | null, strength?: Float32Array | null): Uint8Array {
  const n = COLS * ROWS, map = new Uint8Array(n * 2); if (!patch?.length) return map;
  const in_ = new Float32Array(n), much = new Float32Array(n);
  patch.forEach((s, i) => { in_[s] = 1; much[s] = strength ? strength[i]! : .6; });
  const sharp = in_.slice(), part = blur(in_.slice(), 6); blur(much, 6); blur(in_, 3);
  for (let i = 0; i < n; i++) { map[i * 2] = 255 * (sharp[i] ? Math.max(in_[i]!, .65) : in_[i]!); map[i * 2 + 1] = part[i]! > .002 ? 255 * Math.min(1, much[i]! / part[i]!) : 0; }
  return map;
}
