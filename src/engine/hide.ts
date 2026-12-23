import { nearestSea, spotOf } from "./grid";
import { locate } from "./locate";
import type { Gauge, NetworkFile, Solved } from "./messages";
import { clockErrors, pickGauges } from "./network";
import { tripTimes, type Sea } from "./travelTime";
import type { Settings, Spot } from "./types";

export const HIDE_GAUGES = 8, HIDE_POOL = 16, BROKEN_MIN = 180;

/**
 * "Hide one yourself". Runs a wave out from the hidden square to real gauge spots, makes every clock a bit wrong,
 * then looks for the start from those clocks alone. Only `hours` and `trips` go to locate(), never the hidden square.
 */
export function hideAndFind(sea: Sea, network: NetworkFile, set: Settings, at: Spot, seed: number, broken: boolean,
  tripFrom: (square: number) => Float32Array = (s) => tripTimes(sea, s), step: (done: number, of: number) => void = () => {}): (Solved & { source: Spot }) | null {
  const isSea = (s: number) => sea.depth[s]! > 0, hidden = nearestSea(isSea, at, 1);
  if (hidden < 0) return null;
  const out = tripFrom(hidden);
  const all = network.gauges.map((g) => { const square = nearestSea(isSea, g); return { ...g, square, hours: square < 0 ? Infinity : out[square]! }; });
  const picked = pickGauges(all, HIDE_GAUGES, HIDE_POOL), off = clockErrors(picked.length, network.typicalClockErrorMin, seed);
  const badOne = broken && picked.length ? seed % picked.length : -1;
  const gauges: Gauge[] = picked.map((g, i) => ({ place: g.place, lat: g.lat, lon: g.lon, hours: g.hours + (off[i]! + (i === badOne ? BROKEN_MIN : 0)) / 60 }));
  const trips = picked.map((g, i) => { const t = tripFrom(g.square); step(i + 1, picked.length); return t; });
  const found = locate(gauges.map((g, i) => ({ hours: g.hours, trip: trips[i]! })), set);
  return { gauges, trips, found, source: spotOf(hidden), broken: badOne < 0 ? null : gauges[badOne]!.place };
}
