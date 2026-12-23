import { kmBetween, spotOf } from "./grid";
import type { Found, Settings } from "./types";

/** How far from the pin you must go to take in 90% of the squares that fit almost as well. */
export function patchRadius(pin: number, patch: Int32Array) {
  const at = spotOf(pin), km = Float64Array.from(patch, (s) => kmBetween(at, spotOf(s))).sort();
  return Math.round(km[Math.ceil(0.9 * km.length) - 1]! * 10) / 10;
}
/** "Can't tell" is a real answer. Null means the pin is good enough to give. */
export function whyNot(gauges: number, patchKm: number, disagreeMin: number, s: Settings): Found["why"] {
  if (gauges < s.min_gauges) return "few-gauges";
  if (patchKm > s.max_patch_km) return "wide-patch";
  return disagreeMin > s.max_disagree_min ? "clocks-disagree" : null;
}
