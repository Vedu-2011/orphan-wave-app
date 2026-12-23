import { shortest } from "../src/engine/travelTime";
import { kmBetween } from "../src/engine/grid";
import { CELLS, COLS, ROWS, type Spot } from "../src/engine/types";

/**
 * Trip times on the fine sea map: squares of 1/6 degree, 80 S to 80 N. Same steps and rules as scripts/travel.py in the
 * data project, which made the trip maps on the web page and the published score. The answer comes back on the half-degree grid.
 */
const NY = 960, NX = 2160, N = NY * NX, D = 1 / 6, LOW = Math.log(8e-4), HIGH = Math.log(0.03);
const MOVES = [[0, 1], [1, 0], [1, 1], [1, -1], [1, 2], [1, -2], [2, 1], [2, -1]] as const;
const POND = 300; // fewer joined-up squares than this is a lake
const spot = (s: number): Spot => ({ lat: -80 + (Math.floor(s / NX) + 0.5) * D, lon: -180 + ((s % NX) + 0.5) * D });

/** Takes the unzipped bytes of sea-fine.bin.gz. Runs in Node and in the browser. */
export function openFine(raw: Uint8Array) {
  const slow = new Float32Array(N).fill(NaN); // hours per km, NaN = land
  if (raw.length !== N * 2) throw new Error("The fine sea map is damaged");
  for (let s = 0; s < N; s++) { const v = raw[s]! | (raw[N + s]! << 8); if (v) slow[s] = Math.exp(LOW + ((v - 1) / 65534) * (HIGH - LOW)); }

  const cost = new Float32Array(MOVES.length * N).fill(Infinity), wrap = (x: number) => (x + NX) % NX;
  MOVES.forEach(([dy, dx], m) => {
    const h = Math.sign(dx);
    for (let r = 0; r + dy < NY; r++) {
      const km = kmBetween(spot(r * NX), { lat: spot((r + dy) * NX).lat, lon: spot(0).lon + dx * D });
      for (let c = 0; c < NX; c++) {
        const at = (y: number, x: number) => slow[(r + y) * NX + wrap(c + x)]!;
        let mean = (at(0, 0) + at(dy, dx)) / 2;
        if (dy === 1 && Math.abs(dx) === 1) { if (Number.isNaN(at(0, dx)) && Number.isNaN(at(1, 0))) mean = NaN; } // no squeezing between two land corners
        else if (Math.abs(dx) === 2) mean = (mean + (at(0, h) + at(1, h)) / 2) / 2;
        else if (dy === 2) mean = (mean + (at(1, 0) + at(1, dx)) / 2) / 2;
        if (!Number.isNaN(mean)) cost[m * N + r * NX + c] = km * mean;
      }
    }
  });

  // Join squares into seas, and leave out lakes and ponds.
  const sea = new Uint8Array(N), seen = new Uint8Array(N), group = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (seen[s] || Number.isNaN(slow[s]!)) continue;
    let n = 1; group[0] = s; seen[s] = 1;
    for (let i = 0; i < n; i++) {
      const q = group[i]!, r = Math.floor(q / NX), c = q % NX;
      MOVES.forEach(([dy, dx], m) => {
        const on = (r + dy) * NX + wrap(c + dx), back = (r - dy) * NX + wrap(c - dx);
        if (r + dy < NY && cost[m * N + q]! < Infinity && !seen[on]) { seen[on] = 1; group[n++] = on; }
        if (r >= dy && cost[m * N + back]! < Infinity && !seen[back]) { seen[back] = 1; group[n++] = back; }
      });
    }
    if (n >= POND) for (let i = 0; i < n; i++) sea[group[i]!] = 1;
  }

  // One fine square stands in for each half-degree square: the sea one nearest its middle.
  const standIn = new Int32Array(CELLS).fill(-1);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const k of [4, 1, 3, 5, 7, 0, 2, 6, 8]) {
    const s = (30 + r * 3 + Math.floor(k / 3)) * NX + c * 3 + (k % 3);
    if (sea[s]) { standIn[r * COLS + c] = s; break; }
  }

  return {
    /** The nearest sea square to a gauge and how far away it is, or null past `reach` km. */
    snap(at: Spot, reach: number) {
      let square = -1, km = Infinity;
      const mid = Math.floor((at.lat + 80) / D), rows = Math.ceil(reach / 18) + 1;
      for (let r = Math.max(0, mid - rows); r <= Math.min(NY - 1, mid + rows); r++) for (let c = 0; c < NX; c++) {
        const s = r * NX + c;
        if (!sea[s]) continue;
        const k = kmBetween(at, spot(s)); if (k < km) { km = k; square = s; }
      }
      return km <= reach ? { square, km } : null;
    },
    /** Hours from a fine square to every half-degree square, in steps of 3 seconds like the published maps. */
    trips(square: number) {
      const t = shortest(cost, MOVES, NY, NX, square);
      return Float32Array.from(standIn, (s) => { const v = s < 0 ? Infinity : t[s]! * 1200; return v < 65534.5 ? Math.round(v) / 1200 : Infinity; });
    },
  };
}
