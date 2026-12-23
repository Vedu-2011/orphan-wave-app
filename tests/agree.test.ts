import { describe, expect, it } from "vitest";
import { kmBetween, squareAt } from "../src/engine/grid";
import { toHours } from "../src/engine/load";
import { locate } from "../src/engine/locate";
import { COLS } from "../src/engine/types";
import { events, map, settings } from "./helpers/real";

describe("plan test 9: the browser solver agrees with the Python scorer", () => {
  it("has at least five events", () => expect(events.length).toBeGreaterThanOrEqual(5));
  for (const e of events) it(`${e.year} ${e.place}`, async () => {
    const trips = await Promise.all(e.gauges.map(async (g) => toHours(await map(`tt/${g.node}.u16.gz`))));
    const f = locate(e.gauges.map((g, i) => ({ hours: g.minutes / 60, trip: trips[i]! })), settings)!;
    const want = squareAt(e.result.pin.lat, e.result.pin.lon), dc = Math.abs(f.square % COLS - want % COLS);
    expect(Math.abs((f.square / COLS | 0) - (want / COLS | 0))).toBeLessThanOrEqual(1);
    expect(Math.min(dc, COLS - dc)).toBeLessThanOrEqual(1);
    expect(f.answered).toBe(e.result.answered);
    expect(Math.abs(f.patchKm - e.result.patchKm)).toBeLessThan(5);
    expect(Math.abs(f.disagreeMin - e.result.disagreeMin)).toBeLessThan(0.3);
    expect(Math.abs(kmBetween(f.pin, e.source) - e.result.missKm)).toBeLessThan(60);
  });
  it("opens on an event it can answer, and keeps one it cannot", () => {
    expect(events[0]!.result.answered).toBe(true);
    expect(events.some((e) => !e.good)).toBe(true);
  });
});
