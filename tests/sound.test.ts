import { afterEach, describe, expect, it, vi } from "vitest";
import { Notes, pitch, reached } from "../src/components/sound";
let made = 0, kept: Record<string, string> = {};
const knob = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
class Fake { currentTime = 0; state = "running"; destination = {}; async resume() {} async suspend() {} createGain() { return { gain: knob(), connect: () => ({}) }; } createOscillator() { return { type: "", frequency: knob(), connect: (x: unknown) => x, start() { made++; }, stop() {} }; } }
const fresh = () => { made = 0; vi.stubGlobal("AudioContext", Fake); vi.stubGlobal("localStorage", { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } }); };
afterEach(() => { kept = {}; vi.unstubAllGlobals(); });
describe("notes", () => {
  it("is off at first, and makes nothing until it is turned on", () => { fresh(); const n = new Notes(); n.wake(); n.play(1); expect(made).toBe(0); n.turn(true); expect(made).toBe(1); n.play(2); expect(made).toBe(2); n.turn(false); n.play(2); expect(made).toBe(2); });
  it("remembers the choice", () => { fresh(); new Notes().turn(true); expect(new Notes().on).toBe(true); new Notes().turn(false); expect(new Notes().on).toBe(false); });
  it("still works where nothing can be kept or played", () => { vi.stubGlobal("localStorage", { getItem() { throw new Error(); }, setItem() { throw new Error(); } }); vi.stubGlobal("AudioContext", class { constructor() { throw new Error(); } }); const n = new Notes(); n.turn(true); n.play(1); expect(n.on).toBe(true); });
  it("a crowd of gauges is a short run of notes, not a pile", () => { fresh(); const n = new Notes(); n.turn(true); for (let i = 0; i < 40; i++) n.play(1); expect(made).toBeLessThan(13); });
  it("is higher when the gauge is nearer", () => { const p = [0, 1, 3, 6, 12, 24].map(pitch); expect(p).toEqual([...p].sort((a, b) => b - a)); expect(p[0]).toBeCloseTo(880, 0); expect(p[5]).toBeLessThan(260); });
});
it("finds the gauges the wave just reached, once each and only going out", () => {
  const g = [1, 2, 2, 5].map((hours) => ({ hours })); expect(reached(g, 0, 2)).toEqual([0, 1, 2]); expect(reached(g, 2, 4)).toEqual([]); expect(reached(g, 6, 0)).toEqual([]);
});
