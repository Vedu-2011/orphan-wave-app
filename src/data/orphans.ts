import results from "../../orphans/results.json";

/**
 * The waves in NOAA's list with a missing or doubtful source and four or more gauge clocks. The numbers come from
 * orphans/results.json (one run, plan first). `said` is NOAA's own notes, in my words. tests/orphans.test.ts checks the
 * numbers. The notes were checked by hand against NOAA's comments.
 */
export type Orphan = (typeof results)[number];
const SAY: Record<number, { name: string; day: string; said: string; careful: string }> = {
  2129: { name: "Off South Africa, 1981", day: "1981-05-11", said: "A possible tsunami, filed under landslide, but the source isn’t settled. No big quake came first and the weather was normal. An undersea landslide is one idea.", careful: "It leans on two gauges. Take out Simonstown or Saldanha Bay and the pin moves 368 km. My limit is 60 minutes, so it only just got a pin. Mossel Bay is 104 minutes early and East London 92 late." },
  6008: { name: "Vancouver Island, 2023", day: "2023-08-29", said: "Air-pressure waves made it, and it was very local. No start point is given.", careful: "The clocks agree well. But moving air pushes the sea along a path, and I look for one point. The glow over land is Puget Sound, too narrow for this picture." },
  5483: { name: "US East Coast, 2013", day: "2013-06-13", said: "The cause is complex and still under review. Weather made at least part of it, and an undersea slump may have helped. No start point is given.", careful: "Baltimore’s clock is 683 minutes early for my best spot. It may be a separate wave from the same storm." },
  5988: { name: "Mar del Plata, 2022", day: "2022-12-07", said: "Weather made it. No start point is given.", careful: "The area is small, but the clocks disagree the most here. A small area doesn’t mean a right answer." },
  6155: { name: "South Kuril Islands, 2011", day: "2011-10-16", said: "Weather made it, and three bays of one island recorded it. No start point is given.", careful: "All four gauges sit close together, so they can’t tell one side of the ocean from the other." },
  1856: { name: "Kamchatka, 1956", day: "1956-03-30", said: "A volcano blew up, and its air wave probably made this one. NOAA doesn’t confirm what kind of readings these are.", careful: "I kept it out of the count because of those readings." },
};
const wave = (r: Orphan) => ({ ...r, ...SAY[r.event_id]! });
/** Pins first, then the refusals, in the order they are told on the page. */
export const ORPHANS = [2129, 6008, 5483, 5988, 6155].map((id) => wave(results.find((r) => r.event_id === id)!));
export const APART = wave(results.find((r) => r.exception)!);
export const area = (km2: number) => (km2 >= 1e6 ? `${km2 >= 1e7 ? Math.round(km2 / 1e6) : (km2 / 1e6).toFixed(1)} million km²` : `${km2.toLocaleString("en-US")} km²`);
export const why = (r: Orphan) => (r.answered ? `The clocks disagree by ${Math.round(r.disagree_min)} minutes at the pin.` : r.why === "many far-apart places fit" ? "Too many far-apart places fit." : `Even at my best spot, the clocks disagree by ${Math.round(r.disagree_min)} minutes.`);
