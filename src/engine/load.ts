/** Opens the .u16.gz files described in docs/CONTRACT.md. */
export async function openU16(bytes: ArrayBuffer): Promise<Uint16Array> {
  const b = new Uint8Array(bytes);
  // Some hosts unzip the file on the way. Only unzip it here if it still is a gzip file.
  const raw = b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : bytes;
  if (raw.byteLength !== 432_000) throw new Error(`Map file has ${raw.byteLength} bytes, not 432000`);
  return new Uint16Array(raw);
}
/** Stored in 3-second units. 65535 means the wave cannot get there. */
export const toHours = (v: Uint16Array) => Float32Array.from(v, (x) => (x === 65535 ? Infinity : x / 1200));
