import { describe, expect, it } from "vitest";
import { kmBetween, squareAt } from "../src/engine/grid";
import { locate } from "../src/engine/locate";
import { COLS } from "../src/engine/types";
import { OPENER, SECOND } from "../src/components/words";
import score from "../public/data/score.json";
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
  it("opens on a test wave it answers, and what the first page says about it is true", () => {
    const e = events.find((x) => x.id === OPENER)!, all = events.filter((x) => x.group === "fresh").map((x) => x.result.missKm).sort((a, b) => a - b);
    expect(e.group).toBe("fresh"); expect(e.picked).toBe(true); expect(e.result.answered).toBe(true); expect(e.result.missKm).toBe(89.9);
    expect((all[18]! + all[19]!) / 2).toBeCloseTo(score.medianKm, 0); // the middle miss shown beside it
    expect(all.filter((n) => n > e.result.missKm).length).toBeGreaterThan(19); // "better here than on most"
    const answered = events.filter((x) => x.group === "fresh" && x.result.answered).map((x) => x.result.missKm).sort((a, b) => a - b);
    expect(answered).toHaveLength(score.answered); expect(answered[0]).toBe(e.result.missKm); // "the closest of the 7"
    expect(answered[3]).toBeCloseTo(score.answeredMedianKm, 0); // "their middle miss"
  });
  it("lists Alaska 1946 second, a practice wave with its pin north of the islands, and keeps one that fools it", () => {
    const e = events.find((x) => x.id === SECOND)!;
    expect(e.group).toBe("practice"); expect(e.picked).toBe(true); expect(Math.round(e.result.missKm)).toBe(312);
    expect(e.source.lat).toBeLessThan(54); expect(e.result.pin.lat).toBeGreaterThan(55); // Unimak Island lies between
    expect(events.some((e) => e.picked && e.result.missKm > 1000)).toBe(true);
  });
});
