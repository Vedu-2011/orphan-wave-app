/** Checks the command-line tool's trip maps against the published ones. Run: npx tsx scripts/check-trips.ts [part] [parts] */
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { openFine } from "../cli/fine";
import { openTrips } from "../src/engine/load";
import type { EventFile } from "../src/engine/messages";

const [part = 0, parts = 1] = process.argv.slice(2).map(Number), file = (n: string) => readFileSync(new URL(`../${n}`, import.meta.url));
void (async () => {
  const fine = openFine(gunzipSync(file("cli/sea-fine.bin.gz"))), events = JSON.parse(file("public/data/events.json").toString()) as EventFile[];
  const gauges = [...new Map(events.flatMap((e) => e.gauges).map((g) => [g.node, g])).values()].filter((_, i) => i % parts === part);
  let worst = 0, reach = 0, squares = 0;
  for (const g of gauges) {
    const mine = fine.trips(fine.snap(g, 60)!.square), theirs = await openTrips(new Uint8Array(file(`public/data/tt/${g.node}.bin.gz`)).buffer);
    for (let s = 0; s < mine.length; s++) {
      if ((mine[s] === Infinity) !== (theirs[s] === Infinity)) reach++;
      else if (mine[s] !== Infinity) { worst = Math.max(worst, Math.abs(mine[s]! - theirs[s]!) * 3600); squares++; }
    }
  }
  console.log(`part ${part}: ${gauges.length} gauges, ${squares} squares, worst gap ${worst.toFixed(1)} s, ${reach} squares differ on whether the wave can get there`);
})();
