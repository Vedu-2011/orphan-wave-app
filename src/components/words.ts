import type { EventFile } from "../engine/messages";
import type { Found, Settings } from "../engine/types";

/** "SITKA, AK" -> "Sitka". The catalogue prints places in capitals. */
export function placeName(raw: string) {
  const first = raw.split(/[,(:]/)[0]!.trim();
  return first.toLowerCase().replace(/(^|[\s\-.'])([a-zà-ÿ])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/^D(\d+) Bpr$/i, "Deep-sea gauge $1");
}
const NAMES: Record<number, string> = {
  1762: "Alaska, 1946", 5802: "South Atlantic, 2021", 1867: "Aleutian Islands, 1957", 4682: "Chile, 2010", 5763: "Loyalty Islands, 2021", 2260: "Irian Jaya, Indonesia, 1996",
};
export const eventName = (e: EventFile) => NAMES[e.id] ?? `${placeName(e.place)}, ${e.year}`;
export const km = (n: number) => `${Math.round(n).toLocaleString("en-US")} km`;
export function gap(hours: number) {
  const m = Math.round(hours * 60), h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}
export function whyText(f: Found | null, s: Settings) {
  if (!f || f.why === "few-gauges") return `Fewer than ${s.min_gauges} gauges reached this sea. That is too few to pin a start.`;
  if (f.why === "wide-patch") return "Too many places fit these clocks almost equally well. They are shaded pink.";
  return `Even at the best spot, the gauges disagree by ${Math.round(f.disagreeMin)} minutes on when the wave began.`;
}
