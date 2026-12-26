import { squareAt } from "../engine/grid";
import { COLS, ROWS, type Spot } from "../engine/types";
import { glowMap } from "./glow";
import { filled } from "./soften";

/** Draws the sea floor as a globe on a 2D canvas, with rings, gauges and pins on top. */
const RAD = Math.PI / 180;
type V3 = readonly [number, number, number];
const unit = (lat: number, lon: number): V3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];

export type Mark = Spot & { label: string; bad?: boolean; /** the wave has not reached it yet: an open ring */ waiting?: boolean };
export type Scene = {
  gauges: Mark[]; labels: boolean;
  /** hours each ring has run back from its gauge; below 0 = not started */
  rings: { trip: Float32Array; hours: number; /** the one wave going out, in the wave colour */ hot?: boolean }[];
  patch: Int32Array | null; /** how well each square of it fits, 0..1 */ strength?: Float32Array | null; pin: Spot | null; /** 0..1, how far the pin has dropped */ drop: number; source: Spot | null; /** the pin a visitor put in, in the game */ guess?: Spot | null;
};
export const EMPTY: Scene = { gauges: [], labels: false, rings: [], patch: null, pin: null, drop: 1, source: null };

/** Until the picture of the land is in. */ const LAND = [142, 140, 108] as const, SEA: [number, number, number, number][] = [
  [0, 42, 104, 140], [200, 36, 96, 138], [1500, 27, 82, 130], [3500, 19, 68, 120], [5000, 14, 56, 106], [7500, 10, 42, 86],
];
let asked: Promise<ImageBitmap | null> | null = null;
/** The land with its hills lit, clear where the sea is. Asked for once. */
export const drawnLand = () => (asked ??= fetch("/look/land-drawn.webp").then(async (r) => (r.ok ? createImageBitmap(await r.blob(), { premultiplyAlpha: "none" }) : null)).catch(() => null));
let read: { of: ImageBitmap; data: ImageData } | null = null;
function pixels(of: ImageBitmap) {
  if (read?.of !== of) { const c = document.createElement("canvas"); c.width = of.width; c.height = of.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(of, 0, 0); read = { of, data: g.getImageData(0, 0, of.width, of.height) }; }
  return read.data;
}
export const FOAM = "#edf7f5", CREST = "#ffb565", MARK = "#de360a", CHART = "#fff6ea", INK = "#2a1b16";
/** The same light as on the clay globe: from the upper left. */ const KEY = [-.56, .60, .57] as const;

// Ring lines are traced on every second square, which is plenty for a smooth curve.
const RR = ROWS / 2, RC = COLS / 2;

export class Globe {
  width = 0; height = 0; cx = 0; cy = 0; radius = 0; private dpr = 1;
  private east: V3 = [0, 1, 0]; private north: V3 = [0, 0, 1]; private out: V3 = [1, 0, 0];
  private sea = document.createElement("canvas"); private dry = document.createElement("canvas"); /** the picture of the land, once it is in */ land: ImageBitmap | null = null; private stale = true; private rough = false;
  private grid: Float32Array; /** how much the floor slopes to the north-west at each square, for its light */ private lean: Float32Array;
  /** Trip maps on every second square, smoothed for drawing only. */ private calm = new WeakMap<Float32Array, Float32Array>();
  /** Gets a map ready ahead of time, so the first picture with it is not late. */ ready(trip: Float32Array) { this.calmed(trip); }
  private calmed(trip: Float32Array) {
    let a = this.calm.get(trip);
    if (!a) { a = new Float32Array(RR * RC); for (let r = 0; r < RR; r++) for (let c = 0; c < RC; c++) a[r * RC + c] = trip[r * 2 * COLS + c * 2]!; const dry = a; a = filled(a, RC, RR); for (let i = 0; i < a.length; i++) if (dry[i] === Infinity) a[i] = Infinity; this.calm.set(trip, a); }
    return a;
  }
  constructor(private canvas: HTMLCanvasElement, private depth: Float32Array) {
    this.grid = new Float32Array(RR * RC * 3);
    for (let r = 0; r < RR; r++) for (let c = 0; c < RC; c++) this.grid.set(unit(-74.75 + r, -179.75 + c), (r * RC + c) * 3);
    this.lean = new Float32Array(ROWS * COLS); const at = (r: number, c: number, own: number) => depth[Math.min(ROWS - 1, Math.max(0, r)) * COLS + (c + COLS) % COLS]! || own;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const d = depth[r * COLS + c]!; if (d > 0) this.lean[r * COLS + c] = (at(r, c + 1, d) - at(r, c - 1, d) + at(r - 1, c, d) - at(r + 1, c, d)) / 2; }
  }
  resize(width: number, height: number, cx: number, cy: number, radius: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(this, { width, height, cx, cy, radius });
    this.canvas.width = Math.round(width * this.dpr); this.canvas.height = Math.round(height * this.dpr);
    this.stale = true; this.sheetOf = null;
  }
  look(at: Spot, rough = false) {
    this.out = unit(at.lat, at.lon);
    this.east = [-Math.sin(at.lon * RAD), Math.cos(at.lon * RAD), 0];
    this.north = [-Math.sin(at.lat * RAD) * Math.cos(at.lon * RAD), -Math.sin(at.lat * RAD) * Math.sin(at.lon * RAD), Math.cos(at.lat * RAD)];
    this.rough = rough; this.stale = true; this.sheetOf = null;
  }
  /** Screen spot of a place, or null when it is on the far side. */
  project(p: Spot): [number, number] | null {
    const v = unit(p.lat, p.lon), dot = (a: V3) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
    return dot(this.out) <= 0.02 ? null : [this.cx + this.radius * dot(this.east), this.cy - this.radius * dot(this.north)];
  }
  place(x: number, y: number): Spot | null {
    const u = (x - this.cx) / this.radius, v = (this.cy - y) / this.radius, q = 1 - u * u - v * v;
    if (q <= 0) return null;
    const w = Math.sqrt(q), at = (i: 0 | 1 | 2) => u * this.east[i] + v * this.north[i] + w * this.out[i];
    return { lat: Math.asin(at(2)) / RAD, lon: Math.atan2(at(1), at(0)) / RAD };
  }
  /** Two pictures: the sea, and the land that goes on top of the waves, so no wave is ever drawn over land. */
  private paintSea() {
    const scale = this.rough ? .5 : Math.min(this.dpr, 1.5), size = Math.max(2, Math.ceil(this.radius * 2 * scale)), img = new ImageData(size, size), px = img.data, top = new ImageData(size, size), tx_ = top.data, half = size / 2, { depth, lean: n } = this, pic = this.land ? pixels(this.land) : null;
    this.each(size, (i, lat, lon, u, v, w, q) => {
      // Past the edge of the map (75 degrees) the last row carries on to the pole, as on the clay globe.
      const fr = Math.min(ROWS - 1.001, Math.max(0, (lat + 74.75) * 2)), fc = (lon + 179.75) * 2 + COLS;
      const r = Math.floor(fr), c = Math.floor(fc), ty = fr - r, tx = fc - c, c0 = c % COLS, c1 = (c + 1) % COLS;
      const a = depth[r * COLS + c0]!, b = depth[r * COLS + c1]!, g = depth[(r + 1) * COLS + c0]!, h = depth[(r + 1) * COLS + c1]!;
      const wa = (1 - ty) * (1 - tx), wb = (1 - ty) * tx, wg = ty * (1 - tx), wh = ty * tx, wet = (a > 0 ? wa : 0) + (b > 0 ? wb : 0) + (g > 0 ? wg : 0) + (h > 0 ? wh : 0);
      const near = (a * wa + b * wb + g * wg + h * wh) / (wet || 1), d = lat > 75 ? near + (2600 - near) * Math.min(1, (lat - 75) / 6) : near;
      let k = 1; while (k < SEA.length - 1 && d > SEA[k]![0]) k++;
      const lo = SEA[k - 1]!, hi = SEA[k]!, t = Math.min(1, (d - lo[0]) / (hi[0] - lo[0])), lift = Math.max(-16, Math.min(16, (n[r * COLS + c0]! * wa + n[r * COLS + c1]! * wb + n[(r + 1) * COLS + c0]! * wg + n[(r + 1) * COLS + c1]! * wh) / 70)); // a little light from the north-west shows the ridges
      const shade = .58 + .50 * Math.pow(Math.max(0, (u * KEY[0] + v * KEY[1] + w * KEY[2] + .42) / 1.42), 1.2), rim = Math.min(1, (1 - Math.sqrt(q)) * half);
      px[i] = (lo[1] + (hi[1] - lo[1]) * t - lift) * shade; px[i + 1] = (lo[2] + (hi[2] - lo[2]) * t - lift) * shade; px[i + 2] = (lo[3] + (hi[3] - lo[3]) * t - lift) * shade; px[i + 3] = 255 * rim;
      let R: number = LAND[0], G: number = LAND[1], B: number = LAND[2], A = (wet < .5 && lat < 81) || lat < -75 ? 1 : 0;
      if (pic) { // the four nearest dots of the picture, so the coast is smooth
        const X = Math.min(pic.width - 1.001, Math.max(0, (lon + 180) / 360 * pic.width - .5)), Y = Math.min(pic.height - 1.001, Math.max(0, (90 - lat) / 180 * pic.height - .5)), x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, p = pic.data, j = (y0 * pic.width + x0) * 4, m = pic.width * 4;
        const mix = (o: number) => (p[j + o]! * (1 - fx) + p[j + 4 + o]! * fx) * (1 - fy) + (p[j + m + o]! * (1 - fx) + p[j + m + 4 + o]! * fx) * fy; R = mix(0); G = mix(1); B = mix(2); A = mix(3) / 255;
      }
      tx_[i] = R * shade; tx_[i + 1] = G * shade; tx_[i + 2] = B * shade; tx_[i + 3] = 255 * rim * A;
    });
    for (const [c, m] of [[this.sea, img], [this.dry, top]] as const) { c.width = c.height = size; c.getContext("2d", { willReadFrequently: true })!.putImageData(m, 0, 0); }
    this.stale = false;
  }
  draw(s: Scene) {
    if (!this.radius) return;
    if (this.stale) this.paintSea();
    const g = this.canvas.getContext("2d", { willReadFrequently: true })!; // only used without a real graphics chip, so keep it off the pretend one
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.width, this.height);
    g.drawImage(this.sea, this.cx - this.radius, this.cy - this.radius, this.radius * 2, this.radius * 2);
    if (s.patch) this.paintPatch(g, s.patch, s.strength ?? null);
    g.lineJoin = g.lineCap = "round";
    const line = (trip: Float32Array, hours: number, ...pens: [ink: string, wide: number, see: number][]) => { if (hours <= .05) return; g.beginPath(); if (!this.trace(g, trip, hours)) return; for (const [ink, wide, see] of pens) { g.globalAlpha = see; g.strokeStyle = ink; g.lineWidth = wide; g.stroke(); } };
    for (const r of s.rings) if (r.hours > 0) { // a soft glow, finer and finer ripples behind, one bright crest
      if (r.hot) for (let k = 5; k > 0; k--) line(r.trip, r.hours - k * .55, [FOAM, 7, .07 * .7 ** (k - 1)], [FOAM, 1.5, .42 * .66 ** (k - 1)]);
      line(r.trip, r.hours, ...(r.hot ? [16, 12, 8.5, 5.5] : [9]).map((w): [string, number, number] => [FOAM, w, r.hot ? .07 : .1]), r.hot ? [CREST, 2.2, 1] : [FOAM, 1.4, .72]);
    }
    g.globalAlpha = 1;
    g.drawImage(this.dry, this.cx - this.radius, this.cy - this.radius, this.radius * 2, this.radius * 2);
    this.paintGauges(g, s);
    if (s.source) this.paintSource(g, s.source, s.pin);
    if (s.guess) this.paintPin(g, s.guess, 1, ["#ffffff", "#e9dcc6"]);
    if (s.pin) this.paintPin(g, s.pin, s.drop);
  }
  /** The glow has a sheet of its own. It is drawn again only when the area or the view changes. */ private glow = document.createElement("canvas"); private sheetOf: Int32Array | null = null; /** worked out once for each answer */ private map: Uint8Array | null = null; private glowOf: Int32Array | null = null;
  private paintPatch(g: CanvasRenderingContext2D, patch: Int32Array, strength: Float32Array | null) {
    if (this.sheetOf !== patch) { this.fillSheet(patch, strength); this.sheetOf = patch; }
    g.drawImage(this.glow, this.cx - this.radius, this.cy - this.radius, this.radius * 2, this.radius * 2);
  }
  /** Lit blue water, palest where the clocks agree best, as on the clay globe. */
  private fillSheet(patch: Int32Array, strength: Float32Array | null) {
    if (this.glowOf !== patch) { this.glowOf = patch; this.map = glowMap(patch, strength); }
    const map = this.map!, size = Math.max(2, Math.ceil(this.radius * (this.rough ? .7 : 2))), img = new ImageData(size, size), px = img.data;
    this.each(size, (i, lat, lon) => {
      const fr = Math.min(ROWS - 1.001, Math.max(0, (lat + 74.75) * 2)), fc = (lon + 179.75) * 2 + COLS, r = Math.floor(fr), c = Math.floor(fc), ty = fr - r, tx = fc - c, a = (r * COLS + c % COLS) * 2, b = (r * COLS + (c + 1) % COLS) * 2, up = COLS * 2;
      const at = (k: number) => ((map[a + k]! * (1 - tx) + map[b + k]! * tx) * (1 - ty) + (map[a + up + k]! * (1 - tx) + map[b + up + k]! * tx) * ty) / 255;
      const end = Math.max(0, Math.min(1, (78 - Math.abs(lat)) / 3)), t = Math.max(0, Math.min(1, (at(0) * end * end * (3 - 2 * end) - .22) / .48)), g = Math.max(0, Math.min(1, (at(1) - .05) / .9)), pale = g * g * (3 - 2 * g); if (!t) return;
      px[i] = 41 + 163 * pale; px[i + 1] = 168 + 79 * pale; px[i + 2] = 230 + 12 * pale; px[i + 3] = 255 * t * t * (3 - 2 * t) * (.58 + .20 * pale);
    });
    this.glow.width = this.glow.height = size; this.glow.getContext("2d", { willReadFrequently: true })!.putImageData(img, 0, 0); // kept off the pretend chip too, or the first answer waits 4 seconds
  }
  /** Runs over every dot of the ball, with the place on the map it shows. */
  private each(size: number, f: (i: number, lat: number, lon: number, u: number, v: number, w: number, q: number) => void) {
    const { east: e, north: n, out: o } = this, half = size / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x + .5 - half) / half, v = (half - y - .5) / half, q = u * u + v * v; if (q >= 1) continue; const w = Math.sqrt(1 - q);
      f((y * size + x) * 4, Math.asin(u * e[2] + v * n[2] + w * o[2]) / RAD, Math.atan2(u * e[1] + v * n[1] + w * o[1], u * e[0] + v * n[0] + w * o[0]) / RAD, u, v, w, q);
    }
  }
  /** Marching squares: the line where the trip time equals `level`. */
  private trace(g: CanvasRenderingContext2D, trip: Float32Array, level: number) {
    const map = this.calmed(trip);
    const { grid, east: e, north: n, out: o, radius: R, cx, cy } = this;
    let have = false;
    const xs = [0, 0, 0, 0], ys = [0, 0, 0, 0];
    for (let r = 0; r < RR - 1; r++) for (let c = 0; c < RC; c++) {
      const c1 = c + 1 === RC ? 0 : c + 1, row = r * RC, up = row + RC;
      const a = map[row + c]!, b = map[row + c1]!, d = map[up + c1]!, f = map[up + c]!;
      const A = a > level, B = b > level, D = d > level, F = f > level;
      if (A === B && B === D && D === F) continue;
      if (a === Infinity || b === Infinity || d === Infinity || f === Infinity) continue;
      const ia = (r * RC + c) * 3, ib = (r * RC + c1) * 3, id = ((r + 1) * RC + c1) * 3, ic = ((r + 1) * RC + c) * 3;
      if (grid[ia]! * o[0] + grid[ia + 1]! * o[1] + grid[ia + 2]! * o[2] < 0.02) continue;
      let k = 0;
      const cross = (p: number, q: number, vp: number, vq: number) => {
        const w = (level - vp) / (vq - vp), x = grid[p]! + (grid[q]! - grid[p]!) * w, y = grid[p + 1]! + (grid[q + 1]! - grid[p + 1]!) * w, z = grid[p + 2]! + (grid[q + 2]! - grid[p + 2]!) * w;
        xs[k] = cx + R * (x * e[0] + y * e[1] + z * e[2]); ys[k++] = cy - R * (x * n[0] + y * n[1] + z * n[2]);
      };
      if (A !== B) cross(ia, ib, a, b);
      if (B !== D) cross(ib, id, b, d);
      if (D !== F) cross(id, ic, d, f);
      if (F !== A) cross(ic, ia, f, a);
      for (let j = 0; j + 1 < k; j += 2) { g.moveTo(xs[j]!, ys[j]!); g.lineTo(xs[j + 1]!, ys[j + 1]!); have = true; }
    }
    return have;
  }
  private paintGauges(g: CanvasRenderingContext2D, s: Scene) {
    const taken: [number, number, number, number][] = [], pin = s.pin && this.project(s.pin);
    if (pin) taken.push([pin[0] - 18, pin[1] - 50, 36, 54]); // keep labels off the pin
    const from = s.source && this.project(s.source);
    if (from) taken.push([from[0] - 11, from[1] - 11, 22, 22]);
    g.font = "600 13px 'Schibsted Grotesk Variable', sans-serif"; g.textBaseline = "middle";
    const seen = s.gauges.flatMap((m) => { const p = this.project(m); return p ? [{ m, x: p[0], y: p[1] }] : []; });
    for (const { m, x, y } of seen) {
      this.shadow(g, () => { g.beginPath(); g.arc(x, y, m.waiting ? 4 : 4.6, 0, 7); if (m.waiting) { g.lineWidth = 1.6; g.strokeStyle = CHART; g.stroke(); } else { g.fillStyle = m.bad ? MARK : CHART; g.fill(); } });
      taken.push([x - 6, y - 6, 12, 12]); // no name may cover a dot
    }
    if (!s.labels) return;
    // First gauges get their names first: right of the dot if there is room, else left, else none.
    for (const { m, x: px, y } of seen) {
      const w = g.measureText(m.label).width;
      for (const x of [px + 11, px - 11 - w]) {
        const box: [number, number, number, number] = [x - 3, y - 9, w + 6, 18];
        if (box[0] < 4 || box[0] + box[2] > this.width - 4 || taken.some((t) => box[0] < t[0] + t[2] && t[0] < box[0] + box[2] && box[1] < t[1] + t[3] && t[1] < box[1] + box[3])) continue;
        taken.push(box);
        g.lineWidth = 4; g.strokeStyle = "rgba(42,27,22,.85)"; g.strokeText(m.label, x, y); g.fillStyle = "#fffaf3"; g.fillText(m.label, x, y);
        break;
      }
    }
  }
  private shadow(g: CanvasRenderingContext2D, paint: () => void) { g.shadowColor = "rgba(8,24,48,.55)"; g.shadowBlur = 5 * this.dpr; g.shadowOffsetX = this.dpr; g.shadowOffsetY = 2 * this.dpr; paint(); g.shadowColor = "transparent"; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; }
  private paintSource(g: CanvasRenderingContext2D, at: Spot, pin: Spot | null) {
    const p = this.project(at);
    if (!p) return;
    const q = pin && this.project(pin);
    if (q) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(p[0], p[1]); g.setLineDash([2, 5]); g.lineWidth = 2; g.strokeStyle = CHART; g.stroke(); g.setLineDash([]); }
    this.shadow(g, () => { g.beginPath(); g.arc(p[0], p[1], 8, 0, 7); g.lineWidth = 5.4; g.strokeStyle = "#2a1b16"; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = CHART; g.stroke(); });
  }
  private paintPin(g: CanvasRenderingContext2D, at: Spot, drop: number, ink = ["#f2592c", MARK]) {
    const p = this.project(at);
    if (!p) return;
    const y = p[1] - (1 - drop) * 90;
    g.globalAlpha = Math.min(1, drop * 2.5);
    const skin = g.createRadialGradient(p[0] - 4, y - 35, 1, p[0], y - 30, 17); skin.addColorStop(0, ink[0]!); skin.addColorStop(1, ink[1]!);
    this.shadow(g, () => { g.beginPath(); g.moveTo(p[0], y); g.bezierCurveTo(p[0] - 3, y - 11, p[0] - 12, y - 18, p[0] - 12, y - 30); g.arc(p[0], y - 30, 12, Math.PI, 0); g.bezierCurveTo(p[0] + 12, y - 18, p[0] + 3, y - 11, p[0], y); g.closePath(); g.fillStyle = skin; g.fill(); });
    g.globalAlpha = 1;
  }
  onMap(p: Spot) { return Math.abs(p.lat) < 75; }
  isSea(p: Spot) { return Math.abs(p.lat) < 75 && this.depth[squareAt(p.lat, p.lon)]! > 0; }
}
/** The middle of a group of places, for choosing which way the globe faces. */
export function middleOf(spots: Spot[]): Spot {
  const v = spots.map((p) => unit(p.lat, p.lon)), sum = (i: 0 | 1 | 2) => v.reduce((a, x) => a + x[i], 0);
  const x = sum(0), y = sum(1), z = sum(2);
  return { lat: Math.max(-55, Math.min(55, Math.atan2(z, Math.hypot(x, y)) / RAD)), lon: Math.atan2(y, x) / RAD };
}
