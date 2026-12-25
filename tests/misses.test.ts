import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kmBetween, nearestSea } from "../src/engine/grid";
import { WHY } from "../src/data/misses";
import type { EventFile } from "../src/engine/messages";
import { events, map, trips } from "./helpers/real";

const fresh = events.filter((e) => e.group === "fresh"), of = (id: number) => events.find((e) => e.id === id)!;
const depth = await map("depth_05deg.u16.gz");
/** Clock minus trip time from the recorded source, in minutes. */
const late = async (e: EventFile, from = e.source) => {
  const s = nearestSea((q) => depth[q]! > 0, from);
  return Object.fromEntries(await Promise.all(e.gauges.map(async (g) => [g.place.split(/[,(]/)[0]!.trim(), g.minutes - (await trips(g.node))[s]! * 60]))) as Record<string, number>;
};
describe("the reasons on /misses are true", () => {
  it("covers every test wave that missed by more than 1,000 km, and no others", () =>
    expect(fresh.filter((e) => e.result.missKm > 1000).map((e) => e.id).sort()).toEqual(Object.keys(WHY).map(Number).sort()));
  it("1946: three clocks, nearest 6,575 km, best spot beside Honolulu", () => {
    const e = of(1770); expect(e.gauges).toHaveLength(3); expect(Math.round(e.result.nearestGaugeKm)).toBe(6575);
    expect(kmBetween(e.result.pin, e.gauges.find((g) => g.place.startsWith("HONOLULU"))!)).toBeLessThan(200);
    expect(e.result.patchKm).toBeGreaterThan(5000);
  });
  it("1928: Honolulu fits, Apia is over 2 hours late and Tofino almost 9", async () => { const l = await late(of(1605)); expect(Math.abs(l.HONOLULU!)).toBeLessThan(10); expect(l.APIA! / 60).toBeGreaterThan(2.2); expect(l.APIA! / 60).toBeLessThan(3); expect(Math.abs(l.TOFINO! / 60 - 8.75)).toBeLessThan(0.2); });
  it("1995 and 1994: Port Alberni is over 2 hours early; in 1995 Winter Harbor is over an hour late and the pin beside the gauges fits better", async () => {
    const e = of(2257), l = await late(e), p = Object.values(await late(e, e.result.pin)), spread = (v: number[]) => Math.max(...v) - Math.min(...v);
    expect(l["PORT ALBERNI"]).toBeLessThan(-120); expect(l["WINTER HARBOR"]).toBeGreaterThan(60); expect(spread(p)).toBeLessThan(spread(Object.values(l)) / 2);
    expect(Math.min(...e.gauges.map((g) => kmBetween(g, e.result.pin)))).toBeLessThan(100);
    expect((await late(of(2230)))["PORT ALBERNI"]).toBeLessThan(-120);
  });
  it("1995 and 1994: the same five British Columbia gauges, 409 km apart; only 1995 was answered", () => {
    const a = of(2257), b = of(2230), names = (e: EventFile) => e.gauges.map((g) => g.place).sort();
    expect(names(a)).toEqual(names(b)); expect(names(a).every((n) => n.includes("BRITISH COLUMBIA"))).toBe(true); expect(a.gauges).toHaveLength(5);
    expect(Math.round(a.result.gaugeSpreadKm)).toBe(409); expect(a.result.answered).toBe(true); expect(b.result.answered).toBe(false);
  });
  it("only six used gauges moved over 20 km, Port Alberni is the only one in a test wave", () => {
    const far = readFileSync("open-data/data/arrivals.csv", "utf8").trim().split(/\r?\n/).slice(1).map((l) => l.match(/("[^"]*"|[^,]+)/g)!).filter((r) => r[10] === "1" && Number(r[8]) > 20);
    const name = (r: string[]) => r[3]!.replace(/"/g, "").split(",")[0]!, test = new Set(fresh.map((e) => String(e.id)));
    expect([...new Set(far.map(name))].sort()).toEqual(["BUENAVENTURA", "KITIMAT", "LEGASPI", "PORT ALBERNI", "PUERTO WILLIAMS", "SIWASH BAY"]);
    expect([...new Set(far.filter((r) => test.has(r[0]!)).map(name))]).toEqual(["PORT ALBERNI"]);
  });
  it("1917: all four gauges are north-east of the start", () => {
    const e = of(1444); expect(e.gauges).toHaveLength(4);
    for (const g of e.gauges) { expect(g.lat).toBeGreaterThan(e.source.lat); expect(g.lon).toBeGreaterThan(e.source.lon); }
  });
  it("1929: four good clocks, nearest 3,089 km", async () => {
    const e = of(1613); expect(Math.round(e.result.nearestGaugeKm)).toBe(3089);
    for (const m of Object.values(await late(e))) expect(Math.abs(m)).toBeLessThan(16);
  });
  it("2010: no gauge east of 147°, and the best spot slid east", () => {
    const e = of(5402); for (const g of e.gauges) expect(g.lon).toBeLessThan(147); expect(e.gauges).toHaveLength(3);
    expect(e.result.pin.lon).toBeGreaterThan(e.source.lon + 10);
  });
});
