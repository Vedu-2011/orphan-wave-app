// Runs inside the picture-taking browser: puts the clay globe on an empty page so scripts can photograph it.
import { ClayGlobe, CALM, type Clay } from "../src/components/clay";
import { buildSea, tripTimes, type Sea } from "../src/engine/travelTime";
import { nearestSea } from "../src/engine/grid";
import { openU16 } from "../src/engine/load";
import { COLS, type Spot } from "../src/engine/types";
let globe: ClayGlobe, sea: Sea;
Object.assign(window, {
  async start(size: number, wide: number) {
    const c = document.querySelector("canvas")!; c.style.cssText = `width:${size}px;height:${size}px;display:block`;
    globe = new ClayGlobe(c, true); const t = globe.trouble(); if (t) throw new Error(t);
    const open = async (name: string) => createImageBitmap(await (await fetch(`/look/${name}-${wide === 4096 ? "4k" : "2k"}.webp`)).blob(), { colorSpaceConversion: "none" });
    globe.setLand(await open("land")); globe.setCoast(await open("coast")); globe.setWater(await createImageBitmap(await (await fetch("/look/water.webp")).blob(), { colorSpaceConversion: "none" })); globe.setRelief(await open("relief"), wide);
    sea = buildSea(await openU16(await (await fetch("/data/depth_05deg.u16.gz")).arrayBuffer()));
  },
  trip(layer: number, at: Spot) { globe.setTrip(layer, tripTimes(sea, nearestSea((s) => sea.depth[s]! > 0, at))); },
  /** The trip map on layer 0, packed the way openTrips() in engine/load.ts reads it. */
  packed(at: Spot) {
    const t = tripTimes(sea, nearestSea((s) => sea.depth[s]! > 0, at)), n = t.length, out = new Uint8Array(n * 2 + n / 8), v = new Uint16Array(n);
    for (let s = 0; s < n; s++) {
      const r = Math.floor(s / COLS), c = s % COLS; v[s] = Number.isFinite(t[s]!) ? Math.round(t[s]! * 1200) : (c ? v[s - 1]! : 0);
      const guess = (c ? v[s - 1]! : 0) + (r ? v[s - COLS]! : 0) - (r && c ? v[s - COLS - 1]! : 0), gap = ((v[s]! - guess + 32768) & 65535) - 32768, zig = gap < 0 ? -gap * 2 - 1 : gap * 2;
      out[s] = zig & 255; out[n + s] = zig >> 8; if (!Number.isFinite(t[s]!)) out[n * 2 + (s >> 3)]! |= 1 << (s & 7);
    }
    return Array.from(out);
  },
  patch(squares: number[], strength: number[]) { globe.setPatch(Int32Array.from(squares), Float32Array.from(strength)); },
  shoot(o: { size: number; r: number; at: Spot; scene: Partial<Clay> }) { globe.resize(o.size, o.size, o.size / 2, o.size / 2, o.r); globe.look(o.at); globe.draw({ ...CALM, ...o.scene }); },
});
