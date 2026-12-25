import { packed } from "./soften";

/** Smooths the maps for drawing away from the page, so a phone never stutters while the wave runs. */
self.onmessage = ({ data }: MessageEvent<Float32Array>) => { const map = packed(data); (self as unknown as Worker).postMessage(map, [map.buffer]); };
