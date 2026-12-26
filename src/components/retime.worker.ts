import type { Reading, Settings } from "../engine/types";
import { moved, type MoveAsk, type Moved } from "./retime";

/** Runs the engine's own search again for each new place of the slider, away from the page, so the slider never sticks. */
let of = -1, clocks: Reading[] = [], settings: Settings;
self.onmessage = ({ data: m }: MessageEvent<MoveAsk>) => {
  if ("clocks" in m) { ({ of, clocks, settings } = m); return; }
  if (m.of !== of) return;
  const r: Moved = { ...m, ...moved(clocks, m.gauge, m.by, settings) };
  (self as unknown as Worker).postMessage(r, [r.found?.patch.buffer, r.strength?.buffer, r.map.buffer].filter((b): b is ArrayBuffer => !!b));
};
