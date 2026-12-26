import { hideAndFind } from "./hide";
import { openTrips, openU16 } from "./load";
import { locate } from "./locate";
import type { Ask, EventFile, NetworkFile, Tell } from "./messages";
import { buildSea, tripTimes, type Sea } from "./travelTime";
import { nearestSea, spotOf } from "./grid";
import type { Settings } from "./types";

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let base = "", settings: Settings, events: EventFile[] = [], network: NetworkFile, depth: Float32Array, sea: Sea | null = null;
// Trip maps are big once opened, so only the last few waves are kept.
const KEEP = 6;
const eventTrips = new Map<number, Promise<Float32Array[]>>(), gaugeTrips = new Map<number, Float32Array>();

const get = async (name: string) => { const r = await fetch(base + name); if (!r.ok) throw new Error(`${name}: ${r.status}`); return r; };
const json = async <T,>(name: string) => (await get(name)).json() as Promise<T>;
const map = async (name: string) => openU16(await (await get(name)).arrayBuffer());
const tell = (m: Tell, move: Transferable[] = []) => ctx.postMessage(m, move);

function tripsOf(e: EventFile) {
  let p = eventTrips.get(e.id);
  if (!p) {
    p = Promise.all(e.gauges.map(async (g) => openTrips(await (await get(`tt/${g.node}.bin.gz`)).arrayBuffer())));
    p.catch(() => eventTrips.delete(e.id)); // a dropped connection can be tried again
    eventTrips.set(e.id, p);
    if (eventTrips.size > KEEP) eventTrips.delete(eventTrips.keys().next().value!);
  }
  return p;
}
async function answer(m: Ask) {
  if (m.type === "open") {
    base = m.base;
    const [d, s, e, n] = await Promise.all([map("depth_05deg.u16.gz"), json<Settings>("settings.json"), json<EventFile[]>("events.json"), json<NetworkFile>("network.json")]);
    depth = Float32Array.from(d); settings = s; events = e; network = n;
    tell({ type: "opened", depth, settings, events, typicalClockErrorMin: n.typicalClockErrorMin });
    setTimeout(() => { sea ??= buildSea(depth); }, 0); // ready before the first tap, so the wave starts at once
    return;
  }
  if (m.type === "hide") {
    sea ??= buildSea(depth);
    let first = true;
    const s = sea, r = hideAndFind(s, network, settings, m.spot, m.seed, m.broken, (q) => {
      let t = gaugeTrips.get(q); if (!t) gaugeTrips.set(q, (t = tripTimes(s, q)));
      if (first) { first = false; tell({ type: "hide-out", trip: t, source: spotOf(q) }); }
      return t;
    }, (done, of) => tell({ type: "hide-step", done, of }));
    if (gaugeTrips.size > 130) gaugeTrips.clear(); // hidden spots pile up; the 60 gauges are quick to redo
    // Lakes and closed seas are water, but no gauge can hear them.
    return tell(r?.gauges.length ? { type: "hide-solved", ...r } : { type: "not-sea", cutOff: r !== null });
  }
  if (m.type === "warm") {
    const s = (sea ??= buildSea(depth)), isSea = (q: number) => depth[q]! > 0;
    // One at a time, so a tap never waits behind more than one of them.
    for (const g of network.gauges) {
      const q = nearestSea(isSea, g);
      if (q >= 0 && !gaugeTrips.has(q)) gaugeTrips.set(q, tripTimes(s, q));
      await new Promise((ok) => setTimeout(ok, 15));
    }
    return;
  }
  const e = events.find((x) => x.id === m.id);
  if (!e) throw new Error(`No event ${m.id}`);
  const trips = await tripsOf(e);
  if (m.type === "prepare") return tell({ type: "ready", id: e.id });
  // For the picture only, as with a hidden wave: the real wave going out from the recorded source. locate() below never gets it.
  const s = (sea ??= buildSea(depth)), from = nearestSea((q) => depth[q]! > 0, e.source);
  if (from >= 0) tell({ type: "hide-out", id: e.id, trip: tripTimes(s, from), source: e.source });
  const gauges = e.gauges.map((g) => ({ place: g.place, lat: g.lat, lon: g.lon, hours: g.minutes / 60 }));
  const found = locate(gauges.map((g, i) => ({ hours: g.hours, trip: trips[i]! })), settings);
  tell({ type: "event-solved", id: e.id, gauges, trips, found, broken: null });
}
ctx.onmessage = (ev: MessageEvent<Ask>) => {
  answer(ev.data).catch((err: unknown) => tell({ type: "failed", during: ev.data.type, message: err instanceof Error ? err.message : String(err) }));
};
