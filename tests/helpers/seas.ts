import { CELLS, COLS, ROWS, type Settings } from "../../src/engine/types";
/** Made-up seas for the tests. None of these is real. */
export const flatSea = (depth = 4000) => new Float32Array(CELLS).fill(depth);
/** A made-up uneven sea floor: smooth hills between about 1,500 m and 5,500 m. */
export function hillySea() {
  const d = new Float32Array(CELLS);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
    d[r * COLS + c] = 3500 + 1200 * Math.sin((c / COLS) * 10 * Math.PI) * Math.cos(r / 23) + 800 * Math.sin(r / 11);
  return d;
}
/** Test settings only. The app reads the frozen settings.json from lane os2. */
export const testSettings: Settings = {
  rule: "weighted", a: 0.1, b: 0.1, delta: 10 / 60, min_gauges: 4, max_patch_km: 1000, max_disagree_min: 60, flat_kmh: 713,
};
