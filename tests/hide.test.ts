import { beforeAll, describe, expect, it } from "vitest";
import { kmBetween } from "../src/engine/grid";
import { hideAndFind } from "../src/engine/hide";
import { buildSea, tripTimes, type Sea } from "../src/engine/travelTime";
import { map, network, settings } from "./helpers/real";

describe("hide one yourself, on the real sea floor", () => {
  let sea: Sea; const kept = new Map<number, Float32Array>();
  beforeAll(async () => { sea = buildSea(await map("depth_05deg.u16.gz")); });
  const trip = (s: number) => { if (!kept.has(s)) kept.set(s, tripTimes(sea, s)); return kept.get(s)!; };
  const SPOTS = [[45, -160], [-20, -110], [30, 150], [0, -140], [35, -40], [-15, 80], [-30, 170], [15, -100], [-40, -20], [50, 170]] as const;

  it("reads a spot on land as not sea", () => expect(hideAndFind(sea, network, settings, { lat: 40, lon: -100 }, 1, false, trip)).toBeNull());
  it("finds no gauge that can hear the Caspian", () => expect(hideAndFind(sea, network, settings, { lat: 41.5, lon: 51 }, 1, false, trip)!.gauges).toEqual([]));
  it("breaks exactly one clock, by three hours", () => {
    const at = { lat: 0, lon: -140 }, a = hideAndFind(sea, network, settings, at, 1, false, trip)!, b = hideAndFind(sea, network, settings, at, 1, true, trip)!;
    const moved = b.gauges.map((g, i) => g.hours - a.gauges[i]!.hours).filter((x) => Math.abs(x) > 1e-6);
    expect(moved.length).toBe(1); expect(moved[0]).toBeCloseTo(3, 5);
  });
  it("with exact clocks lands within one square's width", () => {
    for (const [lat, lon] of SPOTS.slice(0, 4)) {
      const r = hideAndFind(sea, { ...network, typicalClockErrorMin: 0 }, settings, { lat, lon }, 1, false, trip)!;
      expect(kmBetween(r.found!.pin, r.source)).toBeLessThan(80);
    }
  });
  it("with noisy clocks, and with one clock broken, an answered pin is never more than 1,000 km off", () => {
    let answered = 0, tries = 0; const miss: number[] = [], brokenRows: string[] = [];
    for (const [lat, lon] of SPOTS) for (const seed of [1, 2, 3]) for (const broken of [false, true]) {
      const r = hideAndFind(sea, network, settings, { lat, lon }, seed, broken, trip)!, km = kmBetween(r.found!.pin, r.source);
      if (!broken) tries++;
      if (r.found!.answered) { if (broken) brokenRows.push(km.toFixed(0)); else { answered++; miss.push(km); } expect(km).toBeLessThan(1000); }
    }
    console.log(`answered ${answered} of ${tries}; misses km ${miss.map((x) => x.toFixed(0)).join(" ")}; one clock broken, answered: ${brokenRows.join(" ")}`);
    expect(answered).toBeGreaterThan(tries / 3);
  });
});
