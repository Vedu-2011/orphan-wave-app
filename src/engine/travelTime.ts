import { kmBetween, spotOf } from "./grid";
import { waveSpeedKmh } from "./speed";
import { CELLS, COLS, ROWS } from "./types";

/**
 * Shortest trip over the sea, by Dijkstra's method. From each square the wave may step in many directions
 * (nearby squares and "knight's moves"), so its path can run close to straight at any angle.
 * Squares get narrow away from the equator, so there are extra long east-west steps for that.
 */
const MOVES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 0], [1, 1], [1, -1], [1, 2], [1, -2], [2, 1], [2, -1], [1, 3], [1, -3], [3, 1], [3, -1],
  [2, 3], [2, -3], [1, 4], [1, -4], [1, 6], [1, -6],
];
const M = MOVES.length;

export type Sea = { depth: Float32Array; /** hours for move m starting at square s, at [m * CELLS + s]; Infinity = land in the way */ cost: Float32Array };

export function buildSea(depth: Float32Array | Uint16Array): Sea {
  const d = Float32Array.from(depth), slow = new Float32Array(CELLS), cost = new Float32Array(M * CELLS).fill(Infinity);
  for (let s = 0; s < CELLS; s++) slow[s] = d[s]! > 0 ? 1 / waveSpeedKmh(d[s]!) : Infinity;
  for (let m = 0; m < M; m++) {
    const [dy, dx] = MOVES[m]!, wide = Math.abs(dx), sign = Math.sign(dx);
    // Squares the straight step passes over, each with its share of the step. Any land among them closes the step.
    const over = passes(dy, wide).map(([y, x, w]) => [y, x * sign, w] as const);
    const n = over.length, offY = over.map((o) => o[0] * COLS), offX = over.map((o) => o[1]), part = over.map((o) => o[2]);
    // A step with two odd sides passes exactly through a corner half-way. It is closed if both squares beside that corner are land.
    const corner = dy % 2 === 1 && wide % 2 === 1, midRow = ((dy - 1) / 2) * COLS, near = sign * ((wide - 1) / 2), far = near + sign;
    for (let r = 0; r + dy < ROWS; r++) {
      const km = kmBetween(spotOf(r * COLS), spotOf((r + dy) * COLS + wide)), row = r * COLS, base = m * CELLS + row;
      for (let c = 0; c < COLS; c++) {
        let mean = 0;
        for (let i = 0; i < n; i++) {
          let x = c + offX[i]!; if (x < 0) x += COLS; else if (x >= COLS) x -= COLS;
          mean += part[i]! * slow[row + offY[i]! + x]!;
        }
        if (corner && slow[row + midRow + ((c + far + COLS) % COLS)] === Infinity && slow[row + midRow + COLS + ((c + near + COLS) % COLS)] === Infinity) mean = Infinity;
        cost[base + c] = km * mean;
      }
    }
  }
  return { depth: d, cost };
}

/** Which squares a step (dy, dx) crosses, and what part of the step lies in each. */
function passes(dy: number, dx: number): [number, number, number][] {
  const share = new Map<string, number>(), n = 240;
  const add = (y: number, x: number, w: number) => { const k = `${y},${x}`; share.set(k, (share.get(k) ?? 0) + w); };
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; add(Math.floor(f * dy + 0.5), Math.floor(f * dx + 0.5), 1 / n); }
  return [...share].map(([k, w]) => { const [y, x] = k.split(",").map(Number) as [number, number]; return [y, x, w]; });
}

/** Hours for a wave from one square to reach every other square. It takes the same time the other way round. */
export function tripTimes(sea: Sea, start: number): Float32Array {
  return sea.depth[start]! > 0 ? shortest(sea.cost, MOVES, ROWS, COLS, start) : new Float32Array(CELLS).fill(Infinity);
}

/** Dijkstra on a grid that joins up east to west. cost[m * cells + s] is the price of move m from square s, or of the same move back to it. */
export function shortest(cost: Float32Array, moves: readonly (readonly [number, number])[], ROWS: number, COLS: number, start: number): Float32Array {
  const CELLS = ROWS * COLS, M = moves.length, DY = moves.map((m) => m[0]), DX = moves.map((m) => m[1]);
  const out = new Float32Array(CELLS).fill(Infinity), done = new Uint8Array(CELLS);
  let cap = 1 << 16, n = 0, key = new Float32Array(cap), val = new Int32Array(cap);
  const push = (k: number, v: number) => {
    if (n === cap) { cap *= 2; const a = new Float32Array(cap), b = new Int32Array(cap); a.set(key); b.set(val); key = a; val = b; }
    let i = n++;
    while (i > 0) { const p = (i - 1) >> 2; if (key[p]! <= k) break; key[i] = key[p]!; val[i] = val[p]!; i = p; }
    key[i] = k; val[i] = v;
  };
  const pop = () => {
    const top = val[0]!, k = key[--n]!, v = val[n]!;
    let i = 0;
    for (;;) {
      const first = 4 * i + 1;
      if (first >= n) break;
      let best = first;
      for (let j = first + 1, end = Math.min(first + 4, n); j < end; j++) if (key[j]! < key[best]!) best = j;
      if (key[best]! >= k) break;
      key[i] = key[best]!; val[i] = val[best]!; i = best;
    }
    key[i] = k; val[i] = v;
    return top;
  };
  out[start] = 0; push(0, start);
  while (n > 0) {
    const s = pop();
    if (done[s]) continue;
    done[s] = 1;
    const t = out[s]!, r = (s / COLS) | 0, c = s - r * COLS;
    for (let m = 0; m < M; m++) {
      const dy = DY[m]!, dx = DX[m]!;
      if (r + dy < ROWS) {
        let x = c + dx; if (x < 0) x += COLS; else if (x >= COLS) x -= COLS;
        const q = (r + dy) * COLS + x, h = t + cost[m * CELLS + s]!;
        if (h < out[q]!) { out[q] = h; push(out[q]!, q); }
      }
      if (r - dy >= 0) {
        let x = c - dx; if (x < 0) x += COLS; else if (x >= COLS) x -= COLS;
        const q = (r - dy) * COLS + x, h = t + cost[m * CELLS + q]!;
        if (h < out[q]!) { out[q] = h; push(out[q]!, q); }
      }
    }
  }
  return out;
}
