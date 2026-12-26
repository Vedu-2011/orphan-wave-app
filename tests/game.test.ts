import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { EventFile } from "../src/engine/messages";
import { bag, clues, FRESH, LEAD, openAsks, PINNED, ROUNDS, UNSURE, verdict } from "../src/components/game";

const events = JSON.parse(readFileSync("public/data/events.json", "utf8")) as EventFile[], of = (id: number) => events.find((e) => e.id === id)!;
describe("beat the app", () => {
  it("only uses real waves with a recorded earthquake, since 1964, and never one from the front page or the orphans", () => {
    expect(new Set(ROUNDS).size).toBe(24);
    for (const id of ROUNDS) { const e = of(id); expect(e.cause).toBe("earthquake"); expect(e.year).toBeGreaterThanOrEqual(1964); expect(e.magnitude).toBeGreaterThan(6); expect(e.gauges.length).toBeGreaterThanOrEqual(4); expect(e.picked).toBe(false); expect(e.source).toBeTruthy(); }
    for (const id of [2129, 6008, 5483, 5988, 6155, 1856]) expect(ROUNDS).not.toContain(id);
  });
  it("knows which ones the app answers, and has some from the test", () => {
    for (const id of PINNED) expect(of(id).result.answered).toBe(true); for (const id of UNSURE) expect(of(id).result.answered).toBe(false);
    expect(ROUNDS.filter((id) => of(id).group === "fresh")).toHaveLength(FRESH);
  });
  it("plays every round once, and starts with one to beat", () => {
    for (let i = 0; i < 50; i++) { const b = bag(); expect([...b].sort()).toEqual([...ROUNDS].sort()); expect(PINNED).toContain(b[0]); }
  });
  it("tells the times only from the first gauge on", () => {
    const e = of(5771), c = clues(e); expect(c[0]!.hours).toBe(LEAD); expect(c.at(-1)!.hours - LEAD).toBeCloseTo((Math.max(...e.gauges.map((g) => g.minutes)) - Math.min(...e.gauges.map((g) => g.minutes))) / 60);
    expect(c.map((g) => g.hours)).toEqual([...c.map((g) => g.hours)].sort((a, b) => a - b)); expect(Object.keys(c[0]!).sort()).toEqual(["hours", "lat", "lon", "place"]);
  });
  it("scores both by the same ruler", () => {
    const s = { lat: 0, lon: 0 }, near = { lat: 1, lon: 0 }, far = { lat: 0, lon: 5 };
    expect(verdict(near, far, true, s)).toMatchObject({ you: 111, won: "you" }); expect(verdict(far, near, true, s).won).toBe("app"); expect(verdict(near, near, true, s).won).toBe("draw"); expect(verdict(near, far, false, s).won).toBe("you"); expect(verdict(far, near, false, s).won).toBe("none"); expect(verdict(near, near, false, s).won).toBe("none"); expect(verdict(near, null, false, s)).toEqual({ you: 111, app: null, won: "none" });
  });
});
describe("maps that failed, when the worker does not say which wave", () => {
  it("one wave open: it is that one, and it can be asked again", () => { const a = openAsks(); a.ask(1); expect(a.failed()).toEqual([1]); a.ask(1); expect(a.solved(1)).toEqual([]); });
  it("a wave that was left fails late: the new one is not blamed, before or after its answer", () => {
    const a = openAsks(); a.ask(1); a.ask(2); expect(a.failed()).toEqual([]); expect(a.solved(2)).toEqual([1]);
    const b = openAsks(); b.ask(1); b.ask(2); expect(b.solved(2)).toEqual([]); expect(b.failed()).toEqual([1]);
  });
  it("the new one fails first: known as soon as the old one is answered, or fails too", () => {
    const a = openAsks(); a.ask(1); a.ask(2); a.failed(); expect(a.solved(1)).toEqual([2]);
    const b = openAsks(); b.ask(1); b.ask(2); b.failed(); expect(b.failed()).toEqual([1, 2]); b.ask(2); expect(b.solved(2)).toEqual([]);
  });
});
