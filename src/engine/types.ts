/** Grid: 300 x 720 squares of 0.5 degrees. Row 0 is the south. See docs/CONTRACT.md. */
export const ROWS = 300, COLS = 720, CELLS = ROWS * COLS, STEP = 0.5, LAT0 = -74.75, LON0 = -179.75;
export type Spot = { lat: number; lon: number };
export type Settings = {
  rule: "mean" | "weighted"; a?: number | null; b?: number | null;
  delta: number; min_gauges: number; max_patch_km: number; max_disagree_min: number; flat_kmh: number;
};
/** hours: the gauge's clock when the wave came (any zero). trip: hours from this gauge to each square, Infinity = cannot reach. */
export type Reading = { hours: number; trip: Float32Array };
export type Found = {
  square: number; pin: Spot; cost: number; startHours: number; disagreeMin: number;
  patch: Int32Array; patchKm: number; answered: boolean; why: null | "few-gauges" | "wide-patch" | "clocks-disagree";
};
