import { CELLS, COLS, ROWS } from "./types";

/** Some hosts unzip the file on the way. Only unzip it here if it still is a gzip file. */
export async function unzip(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const b = new Uint8Array(bytes);
  return b[0] === 0x1f && b[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : bytes;
}
/** Opens the .u16.gz files described in docs/CONTRACT.md. */
export async function openU16(bytes: ArrayBuffer): Promise<Uint16Array> {
  const raw = await unzip(bytes);
  if (raw.byteLength !== 432_000) throw new Error(`Map file has ${raw.byteLength} bytes, not 432000`);
  return new Uint16Array(raw);
}

/**
 * Opens a trip map (tt/<node>.bin.gz) written by pack() in scripts/import-data.py. Nothing is rounded away.
 * Each square is stored as its gap from a guess (left + below - below-left), low bytes first, then high bytes,
 * then one bit per square that is 1 where the wave cannot get to.
 */
export async function openTrips(bytes: ArrayBuffer): Promise<Float32Array> {
  const raw = new Uint8Array(await unzip(bytes)), want = CELLS * 2 + CELLS / 8;
  if (raw.length !== want) throw new Error(`Trip map has ${raw.length} bytes, not ${want}`);
  const v = new Uint16Array(CELLS), hours = new Float32Array(CELLS);
  for (let r = 0, s = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, s++) {
    const zig = raw[s]! | (raw[CELLS + s]! << 8), gap = zig & 1 ? -((zig + 1) >> 1) : zig >> 1;
    const left = c ? v[s - 1]! : 0, below = r ? v[s - COLS]! : 0, both = r && c ? v[s - COLS - 1]! : 0;
    v[s] = left + below - both + gap; // wraps round at 65536, like the packer
    hours[s] = (raw[CELLS * 2 + (s >> 3)]! >> (s & 7)) & 1 ? Infinity : v[s]! / 1200;
  }
  return hours;
}
