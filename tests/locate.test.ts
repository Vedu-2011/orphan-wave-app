import { beforeAll, describe, expect, it } from "vitest";
import { kmBetween, squareAt } from "../src/engine/grid";
import { locate } from "../src/engine/locate";
import { buildSea, type Sea } from "../src/engine/travelTime";
import { COLS } from "../src/engine/types";
import { hillySea, testSettings } from "./helpers/seas";
import { HIDDEN, readings, RING } from "./helpers/readings";

let hilly: Sea;
beforeAll(() => { hilly = buildSea(hillySea()); });

describe("plan tests 5 to 8: finding the start", () => {
  it("5. perfect clocks give back the hidden source within one square", () => {
    for (const s of [HIDDEN, { lat: 30.25, lon: 179.75 }, { lat: -15.25, lon: -150.75 }]) {
      const f = locate(readings(hilly, s, RING), testSettings)!, want = squareAt(s.lat, s.lon);
      expect(Math.abs((f.square / COLS | 0) - (want / COLS | 0))).toBeLessThanOrEqual(1);
      const dc = Math.abs(f.square % COLS - want % COLS);
      expect(Math.min(dc, COLS - dc)).toBeLessThanOrEqual(1);
      expect(f.answered).toBe(true);
      expect(Math.abs(f.startHours)).toBeLessThan(0.1);
    }
  });

  it("6. one clock wrong by 3 hours: close, or Can't tell, never a confident wrong pin", () => {
    for (let bad = 0; bad < RING.length; bad++) for (const by of [-180, 180]) {
      const f = locate(readings(hilly, HIDDEN, RING, RING.map((_, i) => (i === bad ? by : 0))), testSettings)!;
      if (f.answered) expect(kmBetween(f.pin, HIDDEN)).toBeLessThan(300);
    }
  });

  it("7. moving every clock by the same amount does not move the pin", () => {
    const off = [4, -7, 2, 9, -3, 6, -5, 1];
    const a = locate(readings(hilly, HIDDEN, RING, off), testSettings)!, b = locate(readings(hilly, HIDDEN, RING, off, 37.5), testSettings)!;
    expect(b.square).toBe(a.square);
    expect(b.patch.length).toBe(a.patch.length);
    expect(b.startHours - a.startHours).toBeCloseTo(37.5, 3);
  });

  it("8. two gauges, or gauges all in one line of sight, give Can't tell", () => {
    const two = locate(readings(hilly, HIDDEN, RING.slice(0, 2)), testSettings)!;
    expect(two.answered).toBe(false);
    expect(two.why).toBe("few-gauges");
    const line = [-100, -98, -96, -94, -92].map((lon) => ({ lat: 5.25, lon }));
    const l = locate(readings(hilly, HIDDEN, line), testSettings)!;
    expect(l.answered).toBe(false);
    expect(l.why).toBe("wide-patch");
  });
});
