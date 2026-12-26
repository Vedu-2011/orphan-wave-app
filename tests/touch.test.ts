import { describe, expect, it } from "vitest";
import { glideOn, pressed, pressOn, pushed, released, rests } from "../src/components/touch";

describe("a finger on the water", () => {
  it("sinks while held and then rests, so nothing keeps drawing", () => {
    const p = pressed({ lat: 0, lon: 0 }, false); let n = 0, was = 0;
    while (pressOn(p, 1 / 60) && n < 200) { expect(p.deep).toBeGreaterThan(was); was = p.deep; n++; }
    expect(n).toBeLessThan(40); expect(p.deep).toBeGreaterThan(.98);
  });
  it("splashes once after letting go, then is gone within a second", () => {
    const p = pressed({ lat: 0, lon: 0 }, false); pressOn(p, .2); p.down = false; p.splash = 0;
    let t = 0; while (pressOn(p, 1 / 60)) { t += 1 / 60; expect(t).toBeLessThan(1); }
    expect(p).toMatchObject({ deep: 0, splash: 1 });
  });
  it("comes to the same place at any frame rate", () => {
    const a = pressed({ lat: 0, lon: 0 }, false), b = pressed({ lat: 0, lon: 0 }, false);
    for (let i = 0; i < 6; i++) pressOn(a, 1 / 60); pressOn(b, .1); expect(a.deep).toBeCloseTo(b.deep, 6);
  });
  it("is just pressed in, with no movement, for people who asked for less", () => expect(pressed({ lat: 0, lon: 0 }, true).deep).toBe(1));
});

describe("the globe's weight", () => {
  const trail = [0, 16, 32, 48].map((t) => ({ t, lat: 0, lon: t / 10 }));
  it("keeps the hand's speed, slows down and stops by itself", () => {
    const g = released(trail, 50)!; expect(g.lon).toBeCloseTo(100, 0); const at = { lat: 0, lon: 0 }; let t = 0;
    while (glideOn(at, g, 1 / 60)) { t += 1 / 60; expect(t).toBeLessThan(3); } expect(t).toBeGreaterThan(.8); expect(at.lon).toBeGreaterThan(30); expect(at.lon).toBeLessThan(40);
  });
  it("stays still when the hand stopped first, or hardly moved", () => {
    expect(released(trail, 200)).toBeNull(); expect(released([], 0)).toBeNull(); expect(released(trail.map((p) => ({ ...p, lon: p.lon / 50 })), 50)).toBeNull();
  });
  it("still glides when a slow phone sends few moves", () => { const slow = [0, 70, 140].map((t) => ({ t, lat: 0, lon: t / 10 })); expect(released(slow, 210)!.lon).toBeCloseTo(100, 0); expect(released(slow, 400)).toBeNull(); });
  it("never tips over the pole", () => { const at = { lat: 60, lon: 0 }, g = { lat: 300, lon: 0 }; while (glideOn(at, g, 1 / 60)); expect(at.lat).toBe(70); });
  it("goes as far at any frame rate", () => { const a = { lat: 0, lon: 0 }, b = { lat: 0, lon: 0 }, g = { lat: 0, lon: 90 }, h = { ...g }; for (let i = 0; i < 6; i++) glideOn(a, g, 1 / 60); glideOn(b, h, .1); expect(a.lon).toBeCloseTo(b.lon, 6); });
  it("is pushed by the arrow keys only", () => { expect(pushed("ArrowRight", null)!.lon).toBeGreaterThan(0); expect(pushed("a", null)).toBeNull(); });
});

it("knows where a gliding globe will come to rest", () => {
  const at = { lat: 10, lon: 20 }, g = { lat: 60, lon: -200 }, end = rests(at, g); while (glideOn(at, g, 1 / 60));
  expect(Math.hypot(at.lat - end.lat, at.lon - end.lon)).toBeLessThan(1); expect(rests(at, null)).toEqual(at); expect(rests({ lat: 60, lon: 0 }, { lat: 200, lon: 0 }).lat).toBe(70);
});
