import { describe, expect, it } from "vitest";
import { kmBetween, squareAt } from "../src/engine/grid";
import { locate } from "../src/engine/locate";
import { COLS } from "../src/engine/types";
import { events, settings, trips } from "./helpers/real";

describe("plan test 9: the browser solver agrees with the Python scorer on every wave", () => {
  it("has all 163 waves, and all 38 that were scored once", () => {
    expect(events).toHaveLength(163);
    expect(events.filter((e) => e.group === "fresh")).toHaveLength(38);
  });
  for (const e of events) it(`${e.id} ${e.year} ${e.place}`, async () => {
    const t = await Promise.all(e.gauges.map((g) => trips(g.node)));
    const f = locate(e.gauges.map((g, i) => ({ hours: g.minutes / 60, trip: t[i]! })), settings)!;
    const want = squareAt(e.result.pin.lat, e.result.pin.lon), dc = Math.abs(f.square % COLS - want % COLS);
    expect(Math.abs((f.square / COLS | 0) - (want / COLS | 0))).toBeLessThanOrEqual(1);
    expect(Math.min(dc, COLS - dc)).toBeLessThanOrEqual(1);
    expect(f.answered).toBe(e.result.answered);
    expect(Math.abs(f.patchKm - e.result.patchKm)).toBeLessThan(5);
    expect(Math.abs(f.disagreeMin - e.result.disagreeMin)).toBeLessThan(0.3);
    expect(Math.abs(kmBetween(f.pin, e.source) - e.result.missKm)).toBeLessThan(0.2);
  }, 60_000);
  it("opens on an event it can answer, and keeps one that fools it", () => {
    expect(events[0]!.result.answered).toBe(true);
    expect(events.some((e) => e.picked && e.result.missKm > 1000)).toBe(true);
  });
});
