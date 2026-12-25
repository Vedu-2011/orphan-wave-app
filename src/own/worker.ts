import { openFine } from "../../cli/fine";
import { AskMidnight, mustBePast, Oops, readCsv } from "../../cli/lib";
import { solve, type Solved } from "../../cli/solve";
import { openU16, unzip } from "../engine/load";
import type { Settings } from "../engine/types";

export type OwnAsk = { base: string; csv: string; /** yyyy-mm-dd, needed when the times are not dates */ day: string; /** the person says the times are on the right side of midnight */ timesOk: boolean };
export type OwnTell = { type: "step"; text: string } | { type: "solved"; solved: Solved; depth: Uint16Array } | { type: "oops"; message: string; /** set when it is a yes or no question, not a mistake */ ask: Pick<AskMidnight, "yes" | "no"> | null } | { type: "failed" };

const ctx = self as unknown as DedicatedWorkerGlobalScope, tell = (m: OwnTell) => ctx.postMessage(m);
let kit: ReturnType<typeof open> | null = null;
const trips = new Map<number, Float32Array>(); // fixing one time should not work out the other gauges again

async function open(base: string) {
  const get = async (n: string) => { const r = await fetch(base + n); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r; };
  const [d, s, f] = await Promise.all([get("data/depth_05deg.u16.gz"), get("data/settings.json"), get("sea-fine.bin.gz")]);
  const fine = openFine(new Uint8Array(await unzip(await f.arrayBuffer())));
  return { depth: await openU16(await d.arrayBuffer()), set: (await s.json()) as Settings, fine: { snap: fine.snap, trips: (q: number) => { let t = trips.get(q); if (!t) trips.set(q, (t = fine.trips(q))); return t; } } };
}

ctx.onmessage = async ({ data: { base, csv, day, timesOk } }: MessageEvent<OwnAsk>) => {
  try {
    const readings = readCsv(csv, Date.now());
    if (readings.zero === null) {
      if (!day || Number.isNaN(Date.parse(day))) throw new Oops("Tell me the day of the wave in the box above. I only work on past waves.");
      mustBePast(Date.parse(day), Date.now());
    }
    tell({ type: "step", text: "Opening the sea map" });
    if (trips.size > 250) trips.clear();
    const { depth, set, fine } = await (kit ??= open(base)).catch((e: unknown) => { kit = null; throw e; }); // a dropped connection can be tried again
    tell({ type: "solved", depth, solved: solve(readings, set, fine, (n, of) => tell({ type: "step", text: `Tracing back from gauge ${n} of ${of}` }), timesOk) });
  } catch (e) { tell(e instanceof Oops ? { type: "oops", message: e.message, ask: e instanceof AskMidnight ? { yes: e.yes, no: e.no } : null } : { type: "failed" }); }
};
