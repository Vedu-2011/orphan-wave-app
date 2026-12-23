import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { Page } from "@/components/frame";
import { Own } from "@/components/Own";
import { LIMITS, NOT_A_WARNING } from "@/own/report";

export const metadata: Metadata = { title: "Use your own gauge times | Orphan Wave" };
const file = (n: string) => readFileSync(`examples/${n}.csv`, "utf8");

export default function OwnPage() {
  return (
    <Page here="/own" title="Use your own gauge times">
      <p>Have an old tide record, or a table from a paper? Paste the time the wave reached each gauge. You get a best spot, or “Can’t tell”, and a report to keep.</p>
      <p className="stop">{NOT_A_WARNING}</p>
      <Own examples={[
        { name: "Alaska, 1946", day: "1946-04-01", csv: file("alaska-1946") },
        { name: "Kuril Islands, 1995", day: "1995-12-03", csv: file("kuril-1995"), note: "This one fools me. The recorded source is in the Kuril Islands, thousands of kilometres from the spot below." },
      ]} />
      <h2>How far to trust it</h2>
      <ul className="limits">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
      <p><a href="/misses">See every bad miss</a>, or <a href="/how">check the method by hand</a>.</p>
    </Page>
  );
}
