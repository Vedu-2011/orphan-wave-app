import { ClayGlobe, hasChip, type Clay } from "./clay";
import { drawnLand, EMPTY, FOAM, Globe } from "./globe";
import { PRESS_PX, type Press } from "./touch";
import type { Spot } from "../engine/types";

/** What the first screen needs from a globe. The clay one needs a graphics chip; the drawn one works anywhere. */
export type View = {
  readonly clay: boolean; readonly radius: number;
  /** The magnifier over the pin, when it is open. */ readonly lens: { x: number; y: number; r: number; full: number; lean: number } | null; through(p: Spot): [number, number] | null;
  /** Seconds the water has moved, and how much of it is drawn, 0 to 1. */ time: number; detail: number; /** A finger on the water. */ press: Press | null; /** How bright each gauge still flashes, 0 to 1. */ hits: number[];
  resize(w: number, h: number, cx: number, cy: number, r: number, sharp?: number): void; look(at: Spot): void;
  project(p: Spot): [number, number] | null; place(x: number, y: number): Spot | null; onMap(p: Spot): boolean; isSea(p: Spot): boolean;
  /** Gets the sharper sea floor for the magnifier. */ sharpen(p: Spot): Promise<void>;
  setDepth(d: Float32Array): void; setTrip(layer: number, trip: Float32Array): void; /** When the first wave is ready to show. */ first(): Promise<void>; setPatch(p: Int32Array | null, strength?: Float32Array | null, map?: Uint8Array): void; draw(s: Clay): void; close(): void;
};
/** How long a wave waits for its smooth map before it is drawn from the plain one (ms). */ const PATIENCE = 250;
class Clayed extends ClayGlobe {
  readonly clay = true; private helper: Worker | null = null; private seenLast: Clay | null = null;
  /** Maps to smooth, newest for each layer. One at a time goes to the helper, so an old run's maps are never done first. */
  private jobs = new Map<number, { trip: Float32Array; since: number }>(); private doing: { layer: number; trip: Float32Array } | null = null;
  private made = new WeakMap<Float32Array, Uint16Array>(); private told: (() => void)[] = [];
  constructor(canvas: HTMLCanvasElement) {
    super(canvas);
    try {
      const w = (this.helper = new Worker(new URL("./soften.worker.ts", import.meta.url), { type: "module" }));
      w.onmessage = ({ data }: MessageEvent<Uint16Array>) => {
        const d = this.doing; this.doing = null; if (!this.helper || !d) return; this.made.set(d.trip, data);
        if (this.jobs.get(d.layer)?.trip === d.trip) { this.jobs.delete(d.layer); this.upload(d.layer, data); this.shown(d.layer); }
        this.next();
      };
      w.onerror = () => { this.helper = null; const late = [...this.jobs]; this.jobs.clear(); for (const [i, j] of late) { super.setTrip(i, j.trip); this.shown(i); } };
    } catch { this.helper = null; }
  }
  private next() {
    if (this.doing || !this.helper || !this.jobs.size) return;
    const layer = Math.min(...this.jobs.keys()), { trip } = this.jobs.get(layer)!; this.doing = { layer, trip }; this.helper.postMessage(trip);
  }
  private shown(layer: number) { this.waiting.delete(layer); if (!layer) for (const f of this.told.splice(0)) f(); if (this.seenLast) this.draw(this.seenLast); }
  override setTrip(layer: number, trip: Float32Array) {
    const old = this.made.get(trip); if (old || !this.helper) { this.jobs.delete(layer); this.waiting.delete(layer); if (old) this.upload(layer, old); else super.setTrip(layer, trip); return; }
    this.waiting.add(layer); this.jobs.set(layer, { trip, since: performance.now() }); this.next();
  }
  /** Done when the first wave can be drawn, or after a moment without it. */
  first() { return this.waiting.has(0) ? new Promise<void>((ok) => { this.told.push(ok); setTimeout(ok, 1500); }) : Promise.resolve(); }
  override draw(s: Clay) {
    this.seenLast = s; // a slow helper must not hide a wave: one plain map a frame, and the smooth one follows
    const late = s.waves.find((w) => w.hours > 0 && this.waiting.has(w.layer) && performance.now() - (this.jobs.get(w.layer)?.since ?? 0) > PATIENCE), job = late && this.jobs.get(late.layer);
    if (late && job) { super.setTrip(late.layer, job.trip, true); this.waiting.delete(late.layer); }
    super.draw(s);
  }
  override close() { this.helper?.terminate(); this.helper = null; super.close(); }
}

/** Same calls, drawn flat. */
class Drawn implements View {
  readonly clay = false; time = 0; detail = 0; press: Press | null = null; hits: number[] = []; readonly lens = null; private g: Globe | null = null; private trips: Float32Array[] = []; private patch: Int32Array | null = null; private strength: Float32Array | null = null; private land: ImageBitmap | null = null;
  private box: [number, number, number, number, number] = [0, 0, 0, 0, 0]; private at: Spot = { lat: 0, lon: 0 };
  /** While it turns it is drawn coarsely, then once more in full. */ private rest = 0; private last: (() => void) | null = null;
  constructor(private canvas: HTMLCanvasElement) {}
  get radius() { return this.box[4]; }
  setDepth(d: Float32Array) { this.g = new Globe(this.canvas, d); this.g.land = this.land; this.g.resize(...this.box); this.g.look(this.at); }
  resize(w: number, h: number, cx: number, cy: number, r: number) { if ([w, h, cx, cy, r].every((x, i) => x === this.box[i])) return; this.box = [w, h, cx, cy, r]; this.g?.resize(w, h, cx, cy, r); }
  look(at: Spot) { if (at.lat === this.at.lat && at.lon === this.at.lon) return; this.at = at; this.g?.look(at, true); clearTimeout(this.rest); this.rest = window.setTimeout(() => { this.g?.look(this.at); this.last?.(); }, 160); }
  project(p: Spot) { return this.g?.project(p) ?? null; }
  through(p: Spot) { return this.project(p); }
  async sharpen() {}
  place(x: number, y: number) { return this.g?.place(x, y) ?? null; }
  onMap(p: Spot) { return Math.abs(p.lat) < 75; }
  isSea(p: Spot) { return !!this.g?.isSea(p); }
  setTrip(i: number, t: Float32Array) { this.trips[i] = t; this.g?.ready(t); }
  async first() {}
  setPatch(p: Int32Array | null, strength: Float32Array | null = null) { this.patch = p; this.strength = strength; }
  /** The picture of the land. Without it the land is one plain colour. */
  dress(land: ImageBitmap) { this.land = land; if (this.g) { this.g.land = land; this.g.look(this.at); this.last?.(); } }
  draw(s: Clay) {
    this.last = () => this.draw(s);
    this.g?.draw({ ...EMPTY, gauges: s.beads.map((b) => ({ lat: b.lat, lon: b.lon, label: "", bad: b.bad, waiting: !b.bad && b.lit < .5 })), pin: s.pin, drop: 1 - Math.min(1, s.fall), source: s.source, guess: s.guess, patch: s.patch > 0 ? this.patch : null, strength: this.strength,
      rings: s.lift > .1 ? s.waves.flatMap((w) => (this.trips[w.layer] ? [{ trip: this.trips[w.layer]!, hours: w.hours, hot: s.out > .5 }] : [])) : [] });
    const ink = this.canvas.getContext("2d", { willReadFrequently: true }); /* the first call decides, so it asks for the same as globe.ts: off the pretend chip */ if (ink) s.beads.forEach((b, i) => { const k = this.hits[i], q = k && !b.bad ? this.project(b) : null; if (!k || !q) return; const light = ink.createRadialGradient(...q, 0, ...q, 22); light.addColorStop(0, `rgba(255,244,214,${.85 * k})`); light.addColorStop(1, "rgba(255,244,214,0)"); ink.fillStyle = light; ink.beginPath(); ink.arc(...q, 22, 0, 7); ink.fill(); });
    const f = this.press, at = f && (f.deep > 0 || f.splash < 1) ? this.project(f.at) : null, g = at && ink; if (!f || !at || !g) return;
    const dip = g.createRadialGradient(...at, 0, ...at, PRESS_PX * 1.4); dip.addColorStop(0, `rgba(6,22,48,${.5 * f.deep})`); dip.addColorStop(1, "rgba(6,22,48,0)"); g.fillStyle = dip; g.beginPath(); g.arc(...at, PRESS_PX * 1.4, 0, 7); g.fill();
    if (f.splash < 1) { g.globalAlpha = (1 - f.splash) ** 2; g.strokeStyle = FOAM; g.lineWidth = 2.5; for (const k of [1, .55]) { g.beginPath(); g.arc(...at, PRESS_PX * (.45 + 2.1 * (1 - (1 - f.splash) ** 2)) * k, 0, 7); g.stroke(); } g.globalAlpha = 1; }
  }
  close() { clearTimeout(this.rest); }
}
export function openView(canvas: HTMLCanvasElement, plain: boolean): View { return plain || !hasChip() ? new Drawn(canvas) : new Clayed(canvas); }

/** Fetches the carved sea floor. Big, sharp screens get the finer one. */
export async function dress(v: View, wide: boolean) {
  if (v instanceof Drawn) return void drawnLand().then((l) => l && v.dress(l));
  if (!(v instanceof ClayGlobe)) return;
  const size = wide ? "4k" : "2k", open = async (name: string, of = `-${size}`) => { const r = await fetch(`/look/${name}${of}.webp`); if (!r.ok) throw new Error(String(r.status)); return createImageBitmap(await r.blob(), { colorSpaceConversion: "none" }); };
  const [img, land, coast, water] = await Promise.all([open("relief"), open("land"), open("coast"), open("water", "").catch(() => null)]); // without the small waves it is still the same globe
  await v.compiled(); v.setLand(land); v.setCoast(coast); if (water) v.setWater(water); v.setRelief(img, wide ? 4096 : 2048); img.close(); land.close(); coast.close(); water?.close();
  // A weak chip gets simpler water, then still water, and only then the drawn globe.
  for (const d of water ? [1, .5, 0] : [0]) { v.detail = d; if (v.pace() <= 150) return; }
  throw new Error("too slow");
}
