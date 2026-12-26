import { locate } from "../engine/locate";
import type { Found, Reading, Settings, Spot } from "../engine/types";
import { glowMap, strengths } from "./glow";

/** What if one clock were wrong? The same search as always, asked again with one gauge's time moved. */
export type Moved = { /** which answer this belongs to */ of: number; gauge: number; /** minutes, + is late */ by: number; found: Found | null; strength: Float32Array | null; /** the picture of the area, ready for the globe */ map: Uint8Array };
export type MoveAsk = { of: number; clocks: Reading[]; settings: Settings } | { of: number; gauge: number; by: number };
/** How far one clock can be pulled, in minutes, the same as "Break one clock". */ export const MOST = 180;

export function moved(clocks: Reading[], gauge: number, by: number, set: Settings) {
  const all = clocks.map((c, i) => (i === gauge ? { ...c, hours: c.hours + by / 60 } : c)), found = locate(all, set), strength = found && strengths(found.patch, all, found.cost, set);
  return { found, strength, map: glowMap(found?.patch ?? null, strength) };
}
/** One question at a time. While one is being worked out only the newest of the others waits, so the answer never trails behind the hand. */
export class Newest<T> {
  private busy = false; private next: { ask: T } | null = null;
  constructor(private send: (ask: T) => void) {}
  ask(ask: T) { if (this.busy) this.next = { ask }; else { this.busy = true; this.send(ask); } }
  came() { const n = this.next; this.busy = false; this.next = null; if (n) this.ask(n.ask); }
  forget() { this.next = null; }
}
/** Takes the pin part of the way from where it is to where it should be. True while it is not there yet. */
export function follow(at: Spot, to: Spot, s: number) {
  const k = 1 - Math.exp(-s / .07), lon = ((to.lon - at.lon + 540) % 360) - 180, lat = to.lat - at.lat;
  if (Math.hypot(lat, lon) < .03) { at.lat = to.lat; at.lon = to.lon; return false; }
  at.lat += lat * k; at.lon += lon * k; return true;
}
