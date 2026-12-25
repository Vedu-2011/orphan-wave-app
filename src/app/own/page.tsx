import { readFileSync } from "node:fs";
import { Page } from "@/components/frame";
import { Own } from "@/components/Own";
import { km, OPENER, SECOND } from "@/components/words";
import { APART, ORPHANS } from "@/data/orphans";
import { waveOf } from "@/data/read";
import { LIMITS, NOT_A_WARNING } from "@/own/report";
import { about } from "../about";

export const metadata = about("/own", "Use your own gauge times", "Paste the times an old wave reached each gauge. Get a best spot, or “Can’t tell”, and a report to keep. For past waves only.");
const miss = (id: number) => km(waveOf(id).result.missKm);
const file = (n: string) => readFileSync(`examples/${n}.csv`, "utf8");

export default function OwnPage() {
  return (
    <Page here="/own" title="Use your own gauge times" art={1762} open={<><p>Have an old tide record, or a table from a paper? Paste the time the wave reached each gauge. You get a best spot, or “Can’t tell”, and a report to keep.</p>
      <p className="stop">{NOT_A_WARNING}</p></>}>
      <Own examples={[
        { name: "Bismarck Sea, 2002", day: "2002-09-08", csv: file("bismarck-2002"), note: `The recorded source is ${miss(OPENER)} from the spot below. Of the 7 test waves the app answered, this is the closest.` },
        { name: "Alaska, 1946", day: "1946-04-01", csv: file("alaska-1946"), note: `The recorded source is ${miss(SECOND)} from the spot below, on the other side of the Aleutian Islands.` },
        { name: "Kuril Islands, 1995", day: "1995-12-03", csv: file("kuril-1995"), note: "This one fools me. The recorded source is in the Kuril Islands, thousands of kilometres from the spot below." },
      ]} linked={Object.fromEntries([...ORPHANS, APART].map((o) => [o.event_id, { name: o.name, day: o.day, csv: readFileSync(`orphans/examples/${o.event_id}.csv`, "utf8"), note: `${o.name}. NOAA has no sure source for this wave, so I can’t check this against a true answer.` }]))} />
      <section className="tint"><div className="grid top-up"><div className="left"><h2>How far to trust it</h2>
      <p>See <a href="/orphans">five real waves with no sure start</a> or <a href="/misses">every bad miss</a>, or <a href="/how">check the method by hand</a>.</p></div>
      <ul className="limits right">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul></div></section>
    </Page>
  );
}
