import { locate } from "../src/engine/locate";
import type { Found, Settings, Spot } from "../src/engine/types";
import type { openFine } from "./fine";
import { Oops, type Readings, type Row } from "./lib";

/** From gauge times to an answer in words. The command-line tool and the /own page both use this. */
const REACH_KM = 60; // the data project's limit for how far a gauge may sit from open sea
export const place = (p: Spot) => `${Math.abs(p.lat).toFixed(2)}° ${p.lat < 0 ? "S" : "N"}, ${Math.abs(p.lon).toFixed(2)}° ${p.lon < 0 ? "W" : "E"}`;
/** A time on the person's own clock: minutes as they gave them, or a UTC date. */
export const clock = (hours: number, zero: number | null) => (zero === null ? `minute ${Math.round(hours * 60)}` : `${new Date(Math.round((zero + hours * 3.6e6) / 6e4) * 6e4).toISOString().slice(0, 16).replace("T", " ")} UTC`);

export type Solved = {
  rows: Row[]; zero: number | null; found: Found; title: string; lines: string[];
  /** Minutes each gauge is late (+) or early (-) against the start time at the best spot, in the order of the rows. */
  off: number[];
};
type Fine = { snap: ReturnType<typeof openFine>["snap"]; trips(square: number): Float32Array };

export function solve({ rows, zero }: Readings, set: Settings, fine: Fine, step: (n: number, of: number) => void = () => {}): Solved {
  const squares = rows.map((r) => {
    const near = fine.snap(r, REACH_KM);
    if (!near) throw new Oops(`${r.gauge} (${r.lat}, ${r.lon}) is more than ${REACH_KM} km from any sea on my map, which runs from 80° S to 80° N. Check that latitude and longitude are not swapped.`);
    return near.square;
  });
  if (rows.length === 1) throw new Oops(`Can’t tell from one gauge. It fits every spot in the sea equally well. I need at least ${set.min_gauges}.`);
  const readings = rows.map((r, i) => { step(i + 1, rows.length); return { hours: r.hours, trip: fine.trips(squares[i]!) }; });
  const found = locate(readings, set);
  if (!found) throw new Oops("No single spot in the sea can reach all of these gauges. One of them may be on a lake or a closed sea.");
  const off = readings.map((r) => Math.round((r.hours - r.trip[found.square]! - found.startHours) * 60));
  const spot = place(found.pin);
  if (found.answered) return { rows, zero, found, off, title: `Best fit: the wave started near ${spot}`, lines: [
    `Counting back from there, it left at about ${clock(found.startHours, zero)}${zero === null ? " on your clock" : ""}. If that spot is in shallow water, the time can be hours early.`,
    `The gauges disagree by ${Math.round(found.disagreeMin)} minutes there. Spots within about ${Math.round(found.patchKm)} km fit almost as well.`,
    "A pin can still be far off. Read \"Where it fails\" on the site.",
  ] };
  const why = found.why === "few-gauges" ? `I need at least ${set.min_gauges} gauges and you gave ${rows.length}.`
    : found.why === "wide-patch" ? `Places up to ${Math.round(found.patchKm).toLocaleString("en-US")} km apart fit these clocks almost equally well.`
    : `Even at the best spot, the gauges disagree by ${Math.round(found.disagreeMin)} minutes on when the wave began.`;
  return { rows, zero, found, off, title: "Can’t tell where the wave started", lines: [why, `The best single spot is ${spot}, but don’t trust it.`] };
}
