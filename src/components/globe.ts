import { squareAt } from "../engine/grid";
import { COLS, ROWS, type Spot } from "../engine/types";

/** Draws the sea floor as a globe on a 2D canvas, with rings, gauges and pins on top. */
const RAD = Math.PI / 180;
type V3 = readonly [number, number, number];
const unit = (lat: number, lon: number): V3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];

export type Mark = Spot & { label: string; bad?: boolean };
export type Scene = {
  gauges: Mark[]; labels: boolean;
  /** hours each ring has run back from its gauge; below 0 = not started */
  rings: { trip: Float32Array; hours: number }[];
  patch: Int32Array | null; pin: Spot | null; /** 0..1, how far the pin has dropped */ drop: number; source: Spot | null;
};
export const EMPTY: Scene = { gauges: [], labels: false, rings: [], patch: null, pin: null, drop: 1, source: null };

const LAND = [232, 207, 146], SEA: [number, number, number, number][] = [
  [0, 150, 208, 203], [200, 112, 184, 187], [1500, 62, 140, 155], [3500, 30, 101, 124], [5000, 16, 74, 99], [7500, 9, 48, 74],
];
export const FOAM = "#eafaf4", MARK = "#ff5aa8", CHART = "#f3dfa6", INK = "#062b38";

// Ring lines are traced on every second square, which is plenty for a smooth curve.
const RR = ROWS / 2, RC = COLS / 2;

export class Globe {
  width = 0; height = 0; cx = 0; cy = 0; radius = 0; private dpr = 1;
  private east: V3 = [0, 1, 0]; private north: V3 = [0, 0, 1]; private out: V3 = [1, 0, 0];
  private sea = document.createElement("canvas"); private stale = true; private rough = false;
  private grid: Float32Array;
  constructor(private canvas: HTMLCanvasElement, private depth: Float32Array) {
    this.grid = new Float32Array(RR * RC * 3);
    for (let r = 0; r < RR; r++) for (let c = 0; c < RC; c++) this.grid.set(unit(-74.75 + r, -179.75 + c), (r * RC + c) * 3);
  }
  resize(width: number, height: number, cx: number, cy: number, radius: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    Object.assign(this, { width, height, cx, cy, radius });
    this.canvas.width = Math.round(width * this.dpr); this.canvas.height = Math.round(height * this.dpr);
    this.stale = true;
  }
  look(at: Spot, rough = false) {
    this.out = unit(at.lat, at.lon);
    this.east = [-Math.sin(at.lon * RAD), Math.cos(at.lon * RAD), 0];
    this.north = [-Math.sin(at.lat * RAD) * Math.cos(at.lon * RAD), -Math.sin(at.lat * RAD) * Math.sin(at.lon * RAD), Math.cos(at.lat * RAD)];
    this.rough = rough; this.stale = true;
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
  private paintSea() {
    const scale = this.rough ? 0.5 : Math.min(this.dpr, 1.5), size = Math.max(2, Math.ceil(this.radius * 2 * scale)), img = new ImageData(size, size), px = img.data;
    const { east: e, north: n, out: o, depth } = this, half = size / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x + 0.5 - half) / half, v = (half - y - 0.5) / half, q = u * u + v * v;
      if (q >= 1) continue;
      const w = Math.sqrt(1 - q);
      const lat = Math.asin(u * e[2] + v * n[2] + w * o[2]) / RAD, lon = Math.atan2(u * e[1] + v * n[1] + w * o[1], u * e[0] + v * n[0] + w * o[0]) / RAD;
      let R = 214, G = 226, B = 222; // past the edge of the map: ice
      if (lat > -75 && lat < 75) {
        const fr = Math.min(ROWS - 1.001, Math.max(0, (lat + 74.75) * 2)), fc = (lon + 179.75) * 2 + COLS;
        const r = Math.floor(fr), c = Math.floor(fc), ty = fr - r, tx = fc - c, c0 = c % COLS, c1 = (c + 1) % COLS;
        const a = depth[r * COLS + c0]!, b = depth[r * COLS + c1]!, g = depth[(r + 1) * COLS + c0]!, h = depth[(r + 1) * COLS + c1]!;
        const wa = (1 - ty) * (1 - tx), wb = (1 - ty) * tx, wg = ty * (1 - tx), wh = ty * tx;
        const wet = (a > 0 ? wa : 0) + (b > 0 ? wb : 0) + (g > 0 ? wg : 0) + (h > 0 ? wh : 0);
        if (wet < 0.5) [R, G, B] = LAND as [number, number, number];
        else {
          const d = (a * wa + b * wb + g * wg + h * wh) / wet;
          let i = 1; while (i < SEA.length - 1 && d > SEA[i]![0]) i++;
          const lo = SEA[i - 1]!, hi = SEA[i]!, k = Math.min(1, (d - lo[0]) / (hi[0] - lo[0]));
          // A little light from the north-west shows the ridges.
          const lift = Math.max(-16, Math.min(16, (b - a + (a - g)) / 90));
          R = lo[1] + (hi[1] - lo[1]) * k - lift; G = lo[2] + (hi[2] - lo[2]) * k - lift; B = lo[3] + (hi[3] - lo[3]) * k - lift;
        }
      }
      const shade = 0.62 + 0.38 * Math.pow(w, 0.55), i = (y * size + x) * 4;
      px[i] = R * shade; px[i + 1] = G * shade; px[i + 2] = B * shade; px[i + 3] = 255 * Math.min(1, (1 - Math.sqrt(q)) * half);
    }
    this.sea.width = this.sea.height = size;
    this.sea.getContext("2d")!.putImageData(img, 0, 0);
    this.stale = false;
  }
  draw(s: Scene) {
    if (!this.radius) return;
    if (this.stale) this.paintSea();
    const g = this.canvas.getContext("2d")!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.width, this.height);
    g.drawImage(this.sea, this.cx - this.radius, this.cy - this.radius, this.radius * 2, this.radius * 2);
    if (s.patch) this.paintPatch(g, s.patch);
    g.lineJoin = g.lineCap = "round";
    for (const r of s.rings) if (r.hours > 0) {
      g.beginPath(); this.trace(g, r.trip, r.hours);
      g.strokeStyle = "rgba(6,43,56,.45)"; g.lineWidth = 4; g.stroke();
      g.strokeStyle = FOAM; g.lineWidth = 1.7; g.stroke();
    }
    this.paintGauges(g, s);
    if (s.source) this.paintSource(g, s.source, s.pin);
    if (s.pin) this.paintPin(g, s.pin, s.drop);
  }
  private paintPatch(g: CanvasRenderingContext2D, patch: Int32Array) {
    g.fillStyle = "rgba(255,90,168,.42)";
    const size = Math.max(2, (this.radius * 0.5 * RAD) * 1.25);
    // A very large patch is drawn from every few squares, a bit bigger, so it stays quick.
    const skip = Math.max(1, Math.ceil(patch.length / 9000)), side = size * Math.sqrt(skip);
    for (let i = 0; i < patch.length; i += skip) {
      const q = patch[i]!, p = this.project({ lat: -74.75 + 0.5 * Math.floor(q / COLS), lon: -179.75 + 0.5 * (q % COLS) });
      if (p) g.fillRect(p[0] - side / 2, p[1] - side / 2, side, side);
    }
  }
  /** Marching squares: the line where the trip time equals `level`. */
  private trace(g: CanvasRenderingContext2D, trip: Float32Array, level: number) {
    const { grid, east: e, north: n, out: o, radius: R, cx, cy } = this;
    let have = false;
    const xs = [0, 0, 0, 0], ys = [0, 0, 0, 0];
    for (let r = 0; r < RR - 1; r++) for (let c = 0; c < RC; c++) {
      const c1 = c + 1 === RC ? 0 : c + 1, row = r * 2 * COLS, up = row + 2 * COLS;
      const a = trip[row + c * 2]!, b = trip[row + c1 * 2]!, d = trip[up + c1 * 2]!, f = trip[up + c * 2]!;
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
    g.font = "600 13px 'Instrument Sans Variable', sans-serif"; g.textBaseline = "middle";
    const seen = s.gauges.flatMap((m) => { const p = this.project(m); return p ? [{ m, x: p[0], y: p[1] }] : []; });
    for (const { m, x, y } of seen) {
      g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = m.bad ? MARK : CHART; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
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
        g.lineWidth = 4; g.strokeStyle = "rgba(6,43,56,.85)"; g.strokeText(m.label, x, y); g.fillStyle = "#fff8e3"; g.fillText(m.label, x, y);
        break;
      }
    }
  }
  private paintSource(g: CanvasRenderingContext2D, at: Spot, pin: Spot | null) {
    const p = this.project(at);
    if (!p) return;
    const q = pin && this.project(pin);
    if (q) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(p[0], p[1]); g.setLineDash([2, 5]); g.lineWidth = 2; g.strokeStyle = CHART; g.stroke(); g.setLineDash([]); }
    g.beginPath(); g.arc(p[0], p[1], 9, 0, 7); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = CHART; g.stroke();
  }
  private paintPin(g: CanvasRenderingContext2D, at: Spot, drop: number) {
    const p = this.project(at);
    if (!p) return;
    const y = p[1] - (1 - drop) * 90;
    g.globalAlpha = Math.min(1, drop * 2.5);
    g.beginPath(); g.moveTo(p[0], y); g.bezierCurveTo(p[0] - 5, y - 14, p[0] - 15, y - 19, p[0] - 15, y - 31);
    g.arc(p[0], y - 31, 15, Math.PI, 0); g.bezierCurveTo(p[0] + 15, y - 19, p[0] + 5, y - 14, p[0], y); g.closePath();
    g.fillStyle = MARK; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(p[0], y - 31, 5, 0, 7); g.fillStyle = INK; g.fill();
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
