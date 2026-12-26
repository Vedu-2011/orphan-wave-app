import type { Spot } from "../engine/types";

/** What a hand does to the globe. Only sums: the globe draws them, and App keeps time. */

/** A finger on the sea: the water sinks under it, and springs back as a small splash when it lets go. */
export type Press = { at: Spot; down: boolean; /** 0 flat, 1 all the way in */ deep: number; /** 0 = just let go, 1 = no splash or all gone */ splash: number };
/** How wide the dip is on the screen, middle to edge, however big the globe. */ export const PRESS_PX = 34;
const SPLASH_S = .8;
export const pressed = (at: Spot, still: boolean): Press => ({ at, down: true, deep: still ? 1 : 0, splash: 1 });
/** Moves the water on by `s` seconds. True while there is more to come. */
export function pressOn(p: Press, s: number) {
  if (p.down) p.deep = 1 - (1 - p.deep) * Math.exp(-s / .06); else p.deep *= Math.exp(-s / .07);
  if (p.deep < .01 && !p.down) p.deep = 0;
  p.splash = Math.min(1, p.splash + s / SPLASH_S);
  return p.down ? p.deep < .99 : p.deep > 0 || p.splash < 1;
}

/** The globe's weight: how fast it is still turning after a hand let go, in degrees a second. */
export type Glide = { lat: number; lon: number };
export type Trail = { t: number; lat: number; lon: number }[];
const SLOWS_S = .38, STOPS = 2, /** a hard flick carries it about 55 degrees on, so you never lose what you were looking at */ FASTEST = 145, /** how far one arrow key turns it, in degrees */ KEY_TURN = 9;
/** The speed of the hand in its last tenth of a second. A hand that stopped before it let go leaves the globe still; "stopped" is
 * judged against the pace the moves came in, so a slow phone still glides. Times in ms. */
export function released(trail: Trail, now: number): Glide | null {
  const n = trail.length, last = trail[n - 1]; if (n < 2) return null; const first = trail.find((p) => now - p.t <= 100 && p !== last) ?? trail[n - 2];
  if (last.t - first.t < 8 || now - last.t > Math.max(60, Math.min(150, 1.7 * (last.t - trail[n - 2].t)))) return null;
  const s = (last.t - first.t) / 1000, lat = (last.lat - first.lat) / s, lon = (last.lon - first.lon) / s, v = Math.hypot(lat, lon), k = Math.min(1, FASTEST / v);
  return v < STOPS * 4 ? null : { lat: lat * k, lon: lon * k };
}
/** Turns the globe on by `s` seconds and slows it. True while it still turns. */
export function glideOn(at: { lat: number; lon: number }, g: Glide, s: number) {
  const k = Math.exp(-s / SLOWS_S), far = SLOWS_S * (1 - k), lat = at.lat + g.lat * far; at.lat = turned(lat); at.lon += g.lon * far;
  g.lat = at.lat === lat ? g.lat * k : 0; g.lon *= k; return Math.hypot(g.lat, g.lon) > STOPS;
}
/** Where a gliding globe will come to rest. */
export const rests = (at: Spot, g: Glide | null): Spot => ({ lat: turned(at.lat + (g?.lat ?? 0) * SLOWS_S), lon: at.lon + (g?.lon ?? 0) * SLOWS_S });
/** The globe never tips past 70 degrees, so north stays up. */ export const turned = (lat: number) => Math.max(-70, Math.min(70, lat));
const KEYS: Record<string, [number, number]> = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
/** An arrow key gives it a small push; held down, the pushes add up to an even turn. */
export function pushed(key: string, g: Glide | null): Glide | null {
  const k = KEYS[key]; if (!k) return null; const v = { lat: (g?.lat ?? 0) + k[0] * KEY_TURN / SLOWS_S, lon: (g?.lon ?? 0) + k[1] * KEY_TURN / SLOWS_S }, most = Math.min(1, 90 / Math.hypot(v.lat, v.lon)); return { lat: v.lat * most, lon: v.lon * most };
}
