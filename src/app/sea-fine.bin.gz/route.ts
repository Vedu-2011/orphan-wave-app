import { readFileSync } from "node:fs";
export const dynamic = "force-static";
/** The command-line tool's fine sea map, so /own works out trips exactly the way the tool does. */
export const GET = () => new Response(new Uint8Array(readFileSync("cli/sea-fine.bin.gz")), { headers: { "content-type": "application/gzip" } });
