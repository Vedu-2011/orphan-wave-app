import { readFileSync } from "node:fs";
import { FarFromGauges } from "@/components/charts";
import { Page } from "@/components/frame";
import { eventName, km } from "@/components/words";
import { WHY } from "@/data/misses";
import { fresh } from "@/data/read";
import { about } from "../about";
import broken from "../../../open-data/story/broken-clock.json";
import score from "../../../public/data/score.json";

export const metadata = about("/misses", "Where it fails", "The test waves where my pin landed more than 1,000 km from the recorded source, and why.");
const worst = fresh.filter((e) => e.result.missKm > 1000).sort((a, b) => b.result.missKm - a.result.missKm);
const rows = readFileSync("open-data/data/arrivals.csv", "utf8").trim().split("\n").length - 1;
const near = fresh.filter((e) => e.result.nearestGaugeKm <= 300);

// 361 km is from the recount at 750 km an hour: open-data/recount/RECOUNT.md, line 35.
// 85 m and 175 minutes (the 1946 wave) are checked in tests/cli.test.ts.
export default function Misses() {
  return (
    <Page here="/misses" title="Where it fails" side={<p className="big"><b>{score.over1000} of {score.events}</b> test waves came out more than 1,000 km from the recorded source.</p>} open={<><p>Here is every one of them, worst first.</p>
      <p className="key"><span className="k-pin">where the app’s best spot was</span><span className="k-source">recorded source</span><span className="k-gauge">gauges I used</span></p></>}>
      <section><ol className="misses">
        {worst.map((e) => (
          <li key={e.id}>
            <div className="still"><img src={`/look/miss-${e.id}.webp`} width={900} height={900} loading="lazy" decoding="async" alt={`${eventName(e)}: the app’s best spot is ${km(e.result.missKm)} from the recorded source.`} /></div>
            <div className="words"><div>
              <h2>{eventName(e)}</h2>
              <p className="figure">{km(e.result.missKm)}</p></div><div>
              <p>{WHY[e.id]}</p>
              <p>{e.result.answered ? "The app answered." : "The app said “Can’t tell”."} Guessing the first gauge missed by {km(e.result.firstGaugeKm)}, and a flat ocean by {km(e.result.flatKm)}.</p>
              <p><a href={`/?wave=${e.id}`}>Run this wave</a></p>
            </div></div>
          </li>))}
      </ol></section>
      <section><div className="grid"><div className="left">
      <h2>It needs a gauge nearby</h2>
      <p>With a gauge within 300 km of the recorded source, the middle miss was {km(score.nearGauge.medianKm)} and the worst was {km(Math.max(...near.map((e) => e.result.missKm)))}. That was {score.nearGauge.events} waves. For the other {score.farFromGauge.events} the middle miss was {km(score.farFromGauge.medianKm)}.</p>
      <p>I looked at this after scoring, so it is a clue and not a test. In real life you also don’t know the start, so you can’t tell which side of 300 km you are on.</p>
      </div><div className="right"><FarFromGauges /></div></div></section>
      <section><div className="grid"><div className="right">
      <h2>One bad clock can wreck it</h2>
      <p>I set one gauge’s clock 3 hours late, then did the same for every gauge in all {broken.waves} test waves, {broken.runs} tries in all. The middle move of the pin was {km(broken.median_move_km)}. In {broken.moved_over_1000_pct}% of the tries it moved more than 1,000 km.</p>
      <p>I ran this after scoring, so it is a warning about the method and not part of the test. You can try it yourself: hide a wave on the <a href="/">first page</a>, then break one clock.</p>
      </div><p className="big left first"><b>{broken.moved_over_1000_pct}%</b> of the tries with one bad clock moved my pin more than 1,000 km.</p></div></section>
      <section className="tint"><div className="grid top-up"><div className="left">
      <h2>Other weak spots</h2>
      <p>Great quakes do badly. The test had only {score.bigEvents} of magnitude 8 or more, and their middle miss was {km(score.bigMedianKm)}. {score.bigOver1000} of the {score.bigEvents} are on this page.</p>
      <p>“Can’t tell” is a poor judge. It refused {score.refused} of {score.events} waves, and many of those pins were good. It also let the Kuril Islands wave of 1995 through.</p>
      <p>My sea map has squares about 18 km wide, and the pin can only land on a half-degree square, about 55 km from north to south. Harbours, bays and narrow straits are smaller than that, so a wave’s last few minutes to a gauge are a guess.</p>
      <p>When a gauge is up a bay my map doesn’t have, I move it to the nearest sea. Six of the gauges I used moved more than 20 km. Port Alberni is the bad one: it lands on the wrong side of Vancouver Island, so its trips come out more than 2 hours too long. I found this after scoring and left the score alone. Without that gauge the middle miss is the same.</p>
      <p>The other five are Kitimat, Siwash Bay, Puerto Williams, Buenaventura and Legaspi. They land on the right coast. Kitimat and Siwash Bay sit far up inlets that my map cuts short, so their trips are probably a little too short. None of the five is in the {score.events} test waves.</p>
      <p>The start time can be far off too. The pin for Alaska in April 1946 sits in water only 85 metres deep, where waves crawl. That adds about the same delay to every trip, so the clocks still agree, but on a start 175 minutes before the quake. The app never looks at the quake’s time, so it can’t notice.</p>
      <p>The flat ocean uses one speed, 550 km an hour. At 750 its middle miss drops from {km(score.flatKm)} to 361 km, so part of its bad score is that choice of speed.</p>
      </div><div className="right">
      <h2>Check me</h2>
      <p>This is the cleaned table of gauge times I worked from: {rows.toLocaleString("en-US")} readings, made from NOAA’s tsunami records. The “used” column marks the ones the app got, at most 12 a wave.</p>
      <p><a className="main" href="/orphan-wave-gauge-times.csv" download>Download the gauge times (CSV)</a></p>
      <p className="sources">My cleaning is free to use under CC BY 4.0. The records are NOAA’s: NCEI/WDS Global Historical Tsunami Database, <a href="https://doi.org/10.7289/V5PN93H7">doi:10.7289/V5PN93H7</a>. The plan, the scripts and the results are in the open-data folder of the code.</p>
      </div></div></section>
    </Page>
  );
}
