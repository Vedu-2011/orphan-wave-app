import type { Found, Settings, Spot } from "./types";
export type Gauge = Spot & { place: string; hours: number };
export type EventFile = {
  id: number; year: number; month: number; day: number; place: string; country: string; magnitude: number | null; cause: string;
  source: Spot; group: "practice" | "seen" | "fresh"; /** one of the six on the home page */ picked: boolean;
  gauges: { rowId: number; place: string; lat: number; lon: number; minutes: number; node: number }[];
  result: { pin: Spot; flatPin: Spot; missKm: number; firstGauge: string; firstGaugeKm: number; flatKm: number; nearestGaugeKm: number; gaugeSpreadKm: number; patchKm: number; disagreeMin: number; answered: boolean };
};
export type NetworkFile = { typicalClockErrorMin: number; gauges: (Spot & { place: string })[] };
export type Ask =
  | { type: "open"; base: string }
  | { type: "prepare"; id: number }
  /** Work out the gauge trips ahead of time, while nobody is waiting. */
  | { type: "warm" }
  | { type: "event"; id: number }
  | { type: "hide"; spot: Spot; seed: number; broken: boolean };
export type Solved = { gauges: Gauge[]; trips: Float32Array[]; found: Found | null; /** place of the clock made wrong by 3 hours */ broken: string | null };
export type Tell =
  | { type: "opened"; depth: Float32Array; settings: Settings; events: EventFile[]; typicalClockErrorMin: number }
  | { type: "ready"; id: number }
  | ({ type: "event-solved"; id: number } & Solved)
  /** The wave on its way out from the hidden spot or the recorded source, for the picture. The search never sees it. `id`: which real wave, none for a hidden one. */
  | { type: "hide-out"; id?: number; trip: Float32Array; source: Spot }
  | { type: "hide-step"; done: number; of: number }
  | ({ type: "hide-solved"; source: Spot } & Solved)
  | { type: "not-sea"; cutOff: boolean }
  | { type: "failed"; during: Ask["type"]; message: string };
