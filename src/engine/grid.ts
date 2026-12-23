import { COLS, LAT0, LON0, ROWS, STEP, type Spot } from "./types";
const RAD = Math.PI / 180, EARTH_KM = 6371;

export const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
export const spotOf = (square: number): Spot => ({ lat: LAT0 + STEP * Math.floor(square / COLS), lon: LON0 + STEP * (square % COLS) });
export function squareAt(lat: number, lon: number) {
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor((lat - LAT0) / STEP + 0.5)));
  const col = Math.floor((wrapLon(lon) + 180) / STEP) % COLS;
  return row * COLS + col;
}
export function kmBetween(a: Spot, b: Spot) {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(Math.min(1, h)));
}
/** Nearest sea square to a spot, looking outwards up to `reach` squares. -1 if there is none. */
export function nearestSea(isSea: (square: number) => boolean, at: Spot, reach = 4) {
  const home = squareAt(at.lat, at.lon), row = Math.floor(home / COLS), col = home % COLS;
  let best = -1, bestKm = Infinity;
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    const r = row + dy;
    if (r < 0 || r >= ROWS) continue;
    const s = r * COLS + ((col + dx + COLS) % COLS);
    if (!isSea(s)) continue;
    const km = kmBetween(at, spotOf(s));
    if (km < bestKm) { bestKm = km; best = s; }
  }
  return best;
}
