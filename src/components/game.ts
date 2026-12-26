import { kmBetween } from "../engine/grid";
import type { EventFile, Gauge } from "../engine/messages";
import type { Spot } from "../engine/types";

/**
 * Beat the app: real waves with a recorded earthquake to score against, all since 1964, when instruments were good enough to trust it.
 * I left out the six on the front page and every wave known for the people it killed. The orphans have no answer, so they can never be here.
 */
export const PINNED = [2567, 2091, 2103, 2164, 2263, 5609, 2749, 3691, 4312, 4376, 4763, 5430, 5432, 5462, 5763, 5771], UNSURE = [2194, 2208, 5690, 4523, 5571, 2166, 5755, 3019];
export const ROUNDS = [...PINNED, ...UNSURE]; /** how many of them were in the test of 38 */ export const FRESH = 6;

function mixed(all: number[], random: () => number) { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }
/** All the rounds once, in a new order. The first is one where the app gives a pin, so there is something to beat. */
export function bag(random: () => number = Math.random) { const all = mixed(ROUNDS, random), i = all.findIndex((x) => PINNED.includes(x)); return [all[i]!, ...all.slice(0, i), ...all.slice(i + 1)]; }

/** The clocks as a player may see them: counted from the first gauge, so nothing says when or where the wave began. In order. */
export function clues(e: Pick<EventFile, "gauges">): Gauge[] {
  const all = e.gauges.map((g) => ({ place: g.place, lat: g.lat, lon: g.lon, hours: g.minutes / 60 })).sort((a, b) => a.hours - b.hours), first = all[0]!.hours;
  return all.map((g) => ({ ...g, hours: g.hours - first + LEAD }));
}
/** A short dark moment before the first gauge lights, in hours of the replay. */ export const LEAD = .35;

export type Verdict = "you" | "app" | "draw" | "none";
/** Both misses in whole km, as they are shown. When the app cannot tell, it never gets the point: you do if you were closer than its best spot. */
export function verdict(guess: Spot, pin: Spot | null, answered: boolean, source: Spot): { you: number; app: number | null; won: Verdict } {
  const you = Math.round(kmBetween(guess, source)), app = pin && Math.round(kmBetween(pin, source));
  return { you, app, won: app === null ? "none" : you < app ? "you" : !answered ? "none" : you === app ? "draw" : "app" };
}
export const VERDICTS: Record<Verdict, string> = { you: "You were closer.", app: "The app was closer.", draw: "A draw.", none: "The app can’t tell." };

/** Which waves the worker still owes an answer. It says that a wave's maps failed, but not which wave. When as many have failed as are still open, those are the ones. */
export const openAsks = () => {
  let open: number[] = [], lost = 0;
  const gone = () => { if (lost < open.length) return []; const all = open; open = []; lost = 0; return all; };
  return { ask: (id: number) => { open.push(id); }, solved: (id: number) => { const i = open.indexOf(id); if (i >= 0) open.splice(i, 1); return gone().filter((x) => x !== id); }, failed: () => { lost++; return gone(); } };
};
