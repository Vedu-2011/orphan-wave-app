import type { Metadata } from "next";
import { Page } from "@/components/frame";
import { km, placeName } from "@/components/words";
import { APART, area, ORPHANS, why } from "@/data/orphans";
import { fresh } from "@/data/read";
import counts from "../../../orphans/counts.json";
import from from "../../../orphans/from-noaa-spot.json";

export const metadata: Metadata = { title: "Waves with no sure start | Orphan Wave" };
const pins = ORPHANS.filter((o) => o.answered), first = ORPHANS[0]!, answered = fresh.filter((e) => e.result.answered);
const many = (n: number) => n.toLocaleString("en-US");
const PAPERS = [
  ["https://doi.org/10.1029/2002JB001941", "Ortiz and Bilham, 2003", "The 1881 Car Nicobar wave, before modern quake records. They traced back from 5 old tide gauges, to within about 3 minutes on average. Then they matched the shape of the wave."],
  ["https://doi.org/10.5194/nhess-16-1967-2016", "Baptista and others, 2016", "The 1941 Atlantic wave. They traced it back to about 10 km from the quake’s centre, to within about 7 minutes on average."],
  ["https://doi.org/10.1093/gji/ggu297", "Heidarzadeh and Satake, 2014", "The 2013 Pakistan wave. Tracing back gave a place. Wave models then pointed to an undersea slump, which they call a possible source."],
  ["https://doi.org/10.1126/sciadv.aaz1377", "Ye and others, 2020", "The 2018 Anak Krakatau wave. Four gauges traced back to the volcano. Satellite pictures and quake records showed the landslide."],
  ["https://doi.org/10.5194/nhess-3-341-2003", "Pires and Miranda, 2003", "On the method. Tracing back can find the edge of a source, but not its shape."],
] as const;

export default function Orphans() {
  return (
    <Page here="/orphans" title="Waves with no sure start" side={<p className="big"><b>{pins.length} of {ORPHANS.length}</b> got a pin. For the rest I can’t tell.</p>} open={<><p>These are real waves. NOAA lists each one with a missing or doubtful source. Nobody has a sure answer to check me against, so a pin here is a guess and not a solution.</p>
      <p className="key"><span className="k-pin">my best spot</span><span className="k-patch">fits nearly as well (the glow)</span><span className="k-source">NOAA’s rough spot</span><span className="k-gauge">gauges I used</span></p></>}>
      <section><ol className="misses waves5">
        {ORPHANS.map((o) => (
          <li key={o.event_id}>
            <div className="still"><img src={`/look/orphan-${o.event_id}.webp`} width={900} height={900} loading="lazy" decoding="async" alt={`${o.name}: ${o.answered ? "a pin" : "no pin"}, and a glow over ${area(o.patch_area_km2)} that fits nearly as well.`} /></div>
            <div className="words"><div>
              <h2>{o.name}</h2>
              <p className="figure">{o.answered ? "Pin" : "Can’t tell"}</p></div><div>
              <p><b>{area(o.patch_area_km2)} fits nearly as well.</b> {o.used} gauges. {why(o)}</p>
              <p><b>NOAA’s notes:</b> {o.said}</p>
              <p>{o.careful}</p>
              <p><a href={`/own?wave=${o.event_id}`}>Run these clocks</a></p>
            </div></div>
          </li>))}
      </ol></section>
      <section><div className="grid"><div className="left">
      <h2>South Africa’s clocks need a look</h2>
      <p>For 1981, NOAA gives a rough spot that someone else worked out from arrival times. My pin is {km(first.noaa_km!)} from it. Before running, I set a target of 200 km, so I missed it.</p>
      <p>I then started a wave at NOAA’s spot and asked when it had to leave to match each clock. The four western gauges agree within about half an hour. Port Elizabeth and East London say about two and a half hours later.</p>
      <p>Three gauges are listed at exactly 14:35. NOAA’s start time, {from.noaa_start}, is over two hours before any of these. I can’t say which clock is wrong, or if any is. Someone with the original tide records could check.</p>
      <p>NOAA’s spot came from arrival times, so I expected some gauges to agree with it. The late ones are the odd part.</p>
      <p>I looked at this after the run, so it is a clue and not a test.</p>
      </div>
      <div className="right sum"><table>
        <caption className="hush">When the 1981 wave had to leave NOAA’s spot to match each gauge’s clock</caption>
        <thead><tr><th scope="col">Gauge</th><th scope="col">Clock</th><th scope="col">Had to leave</th></tr></thead>
        <tbody>{from.gauges.map((g) => <tr key={g.noaa_row}><th scope="row">{g.gauge === "KNYSA" ? "Knysna" : placeName(g.gauge)}</th><td>{g.clock}</td><td className="mine">{g.left}</td></tr>)}</tbody>
      </table></div></div></section>
      <section className="tint"><div className="grid top-up"><div className="left">
      <h2>Tracing waves back is old</h2>
      <p>These five papers do it with checked clocks, wave models or other evidence. I use NOAA’s listed times as they are.</p>
      {PAPERS.map(([to, who, did]) => <p key={to}><a href={to}>{who}</a>. {did}</p>)}
      <p>What I add is small. I ran one fixed rule on every wave in this list with enough clocks, and I show the refusals too.</p>
      </div><div className="right">
      <h2>How I picked them</h2>
      <p>NOAA lists {many(counts.all)} tsunamis. For {counts.no_place_or_cause}, it has no position, or an unknown or doubtful cause. For {counts.only_unsure_it_was_a_tsunami} more, it isn’t sure there was a tsunami.</p>
      <p>Only {counts.with_a_gauge_clock} of all these have a gauge clock, and {ORPHANS.length} have the four or more I need. I wrote the plan first and ran it once.</p>
      <p>NOAA puts three of the five down to weather, and a fourth at least partly. Weather pushes the sea along a path, and I look for one point, so they are a poor fit for my method. Only 1981 is a real “where did it start?” case.</p>
      <p>A pin can be badly wrong. In my test, {answered.filter((e) => e.result.missKm > 1000).length} of the {answered.length} waves I answered was more than 1,000 km off, with no warning.</p>
      <h3>One more, kept apart</h3>
      <p><b>{APART.name}: can’t tell.</b> {APART.said} {area(APART.patch_area_km2)} fits nearly as well. {APART.careful} <a href={`/own?wave=${APART.event_id}`}>Run these clocks</a></p>
      <p className="sources">Records: NCEI/WDS Global Historical Tsunami Database, <a href="https://doi.org/10.7289/V5PN93H7">doi:10.7289/V5PN93H7</a>. The plan, the clocks with NOAA’s row numbers and the results are in the orphans folder of the code.</p>
      </div></div></section>
    </Page>
  );
}
