import type { EventFile } from "../engine/messages";
import type { Found, Settings } from "../engine/types";

/** "SITKA, AK" -> "Sitka". The catalogue prints places in capitals. */
export function placeName(raw: string) {
  const first = raw.split(/[,(:]/)[0]!.trim();
  return first.toLowerCase().replace(/(^|[\s\-.'])([a-zà-ÿ])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/^D(\d+) Bpr$/i, "Deep-sea gauge $1");
}
const NAMES: Record<number, string> = {
  1762: "Alaska, 1946", 1902: "Chile, 1960", 5413: "Japan, 2011", 5802: "South Atlantic, 2021", 2398: "Bismarck Sea, 2002", 2257: "Kuril Islands, 1995",
};
// The catalogue's shorthand, written out.
const PLACES: Record<string, string> = {
  "OFF COAST": "Off Ecuador", "NEAR NORTH COAST": "North coast of Indonesia", "NORTHEASTERN COAST": "Dominican Republic", "TOHUKU, JAPAN": "Tohoku",
  "HONSHU: S COAST": "South coast of Honshu", "HONSHU: W COAST": "West coast of Honshu", "TAIWAN:  SOUTHEAST OF": "Southeast of Taiwan",
  "S OF RAOUL ISLAND, KERMADEC ISLANDS": "South of Raoul Island", "OFF W. COAST OF SUMATRA": "West coast of Sumatra", "OFF W. COAST OF N SUMATRA": "Northwest Sumatra",
  "E. COAST HONSHU ISLAND": "East coast of Honshu", "SOUTH COAST HONSHU ISLAND": "South coast of Honshu", "OFF COAST GWADAR": "Off Gwadar",
  "OFF COAST OF HONSHU ISLAND": "Off Honshu", "OFF EAST COAST OF HONSHU ISLAND": "East coast of Honshu", "OFF SOUTHEAST COAST KII PENINSULA": "Kii Peninsula",
  "OFF FUKUSHIMA PREFECTURE": "Off Fukushima", "OFF WEST COAST OF SOUTH ISLAND": "West of South Island",
};
const SIDES: Record<string, string> = { "N.": "North", "S.": "South", "E.": "East", "W.": "West", "NW.": "Northwest", "SE.": "Southeast" };
export const wavePlace = (e: EventFile) => PLACES[e.place] ?? placeName(e.place.replace(/^(N|S|E|W|NW|SE)\. /, (m) => `${SIDES[m.trim()]} `)).replace(/ Of /g, " of ");
export const eventName = (e: EventFile) => NAMES[e.id] ?? `${wavePlace(e)}, ${e.year}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const eventDate = (e: EventFile) => `${MONTHS[e.month - 1]} ${e.day}, ${e.year}`;
/** The wave the first page opens on, and the one listed second. The opener is a test wave, never used to choose the rule. */
export const OPENER = 2398, SECOND = 1762;
/** What part this wave played, so nobody mistakes a practice wave for a test. */
export const GROUPS = {
  fresh: { title: "The test", line: "I scored this wave once, after the rule was fixed." },
  seen: { title: "Seen in an early trial", line: "I saw this wave in an early trial, so it is not in the test score." },
  practice: { title: "Used to choose the rule", line: "I used this wave to choose the rule, so it is not in the test score." },
} as const;
export const km = (n: number) => `${Math.round(n).toLocaleString("en-US")} km`;
export function gap(hours: number) {
  const m = Math.round(hours * 60), h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}
export function whyText(f: Found | null, s: Settings) {
  if (!f || f.why === "few-gauges") return `Fewer than ${s.min_gauges} gauges is too few to pin a start.`;
  if (f.why === "wide-patch") return "Too many places fit these clocks almost equally well (shaded pink).";
  return `Even at the best spot, the gauges disagree by ${Math.round(f.disagreeMin)} minutes on when the wave began.`;
}
