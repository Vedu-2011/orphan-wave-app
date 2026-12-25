import type { Metadata } from "next";
import { App } from "@/components/App";
import { ThreeWays } from "@/components/charts";
import { Seen } from "@/components/Seen";
import { eventName, km, OPENER, placeName } from "@/components/words";
import { events, waveOf } from "@/data/read";
import score from "../../public/data/score.json";

export const metadata: Metadata = { alternates: { canonical: "/" } };
const six = events.filter((e) => e.picked).sort((a, b) => Number(b.id === OPENER) - Number(a.id === OPENER)).map((e) => ({ id: e.id, name: eventName(e), off: km(e.result.missKm) }));
const japan = waveOf(5413), bismarck = waveOf(OPENER), kuril = waveOf(2257);
const pinned = ({ lat, lon }: { lat: number; lon: number }) => `${Math.abs(lat)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon)}° ${lon < 0 ? "W" : "E"}`;
const STEPS = [
  ["out", "8 hours out", "The wave goes out.", "Deep water carries it fast, shallow water slowly. So depth alone gives me the trip time from any square of sea."],
  ["back", "Back to 4 hours", "I run it back.", "Each white ring shows where the wave could have been, going by one tide gauge."],
  ["meet", "Back to 0", "The rings meet.", `I put the pin where the clocks agree best. Here that is ${km(japan.result.missKm)} from the recorded source.`],
] as const;

export default function Page() {
  const how = (
    <section className="how">
      <div className="grid"><h2 className="left">Follow one wave <i>back home.</i></h2>
        <p className="right">This is {eventName(japan)}, a wave I had already seen in an early trial. Every square of sea has its own depth, and the depth sets the wave’s speed. You can <a href="/how">check one trip by hand</a> with a calculator.</p></div>
      <ol className="steps">{STEPS.map(([file, time, title, text]) => <li key={file}>
        <img src={`/look/how/${file}.webp`} alt="" width={1100} height={1100} loading="lazy" decoding="async" /><p className="time">{time}</p><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
    </section>
  );
  return (
    <App six={six} how={how}>
      <section className="proof"><div className="grid">
        <div className="left"><h2>Middle miss:<br /><i>{km(score.medianKm)}.</i></h2>
          <p>I fixed the rule first. Then I scored it once, on {score.events} real waves it had never been scored on.</p>
          <p>Each dot is one of them. Farther right is a bigger miss, and the bar marks the middle wave. The same numbers are in <a href="/waves">a table</a>.</p></div>
        <div className="right"><Seen><ThreeWays /></Seen></div>
      </div></section>
      <section className="limits3"><div className="grid">
        <div className="say-so"><h2>It says <i>“Can’t tell”</i> too&nbsp;often.</h2>
          <p>It refused {score.refused} of the {score.events}, with a middle miss of <span className="nb">{km(score.refusedMedianKm)}</span>. The {score.answered} it answered had <span className="nb">{km(score.answeredMedianKm)}</span>. <a href="/misses">See where it fails</a>.</p></div>
        <div className="counts">{([["lit", score.answered, "answered"], ["", score.refused, "refused"]] as const).map(([lit, n, word]) => <div key={word}>
          <p><b>{n}</b> {word}</p><div className={`beads ${lit}`} aria-hidden="true">{Array.from({ length: n }, (_, i) => <span key={i} />)}</div></div>)}</div>
        <figure className="wrong"><img src={`/look/miss-${kuril.id}.webp`} width={900} height={900} loading="lazy" decoding="async" alt="" />
          <figcaption>{eventName(kuril)}. It answered, and was <b className="nb">{km(kuril.result.missKm)} off.</b></figcaption></figure>
        <div className="rest"><div><h3>The lead could be luck.</h3><p>My pin beat the first gauge in {score.closerThanFirst} of {score.events} waves. That is too few to be sure.</p></div>
        <div><h3>Your hidden wave is not a real test.</h3><p>It travels over the same map I search with. A real one does not.</p></div></div>
      </div></section>
      <section className="tried"><div className="grid">
        <blockquote className="left"><p>“What an amazing project to tackle! Math, hydrology, and computer programming. I’m giving you an A+.”</p></blockquote>
        <div className="right"><h2>One tester so far.</h2>
          <p><b>Jeff Johnson</b>, Trustee, Seaside Tsunami Amateur Radio Society</p>
          <p>He used it twice. He works with live tsunami monitoring, so at first he assumed this was that too. He told me he does not know enough to judge the answer. So he liked the project, but he has not checked my results.</p></div>
      </div></section>
      <section className="last band"><div className="grid">
        <div className="paper"><table>
          <caption>{eventName(bismarck)}</caption>
          <thead><tr><th scope="col">Gauge</th><th scope="col">Wave got there</th></tr></thead>
          <tbody>{bismarck.gauges.map((g) => <tr key={g.rowId}><th scope="row">{placeName(g.place)}</th><td>{g.minutes} min</td></tr>)}</tbody>
        </table><p><span>My pin</span> {pinned(bismarck.result.pin)}</p></div>
        <div className="right"><h2>Got your own <i>gauge times?</i></h2>
          <p>Paste them in and get a best spot, or “Can’t tell”, with a report to keep. I tried it on <a href="/orphans">five real waves with no sure start</a>. I made this for people who study past tsunamis. Nothing you paste leaves your browser.</p>
          <a className="main" href="/own">Use my own times</a></div>
      </div></section>
      <footer className="sources"><div className="grid"><div className="left"><p className="name">Orphan Wave</p><p className="links"><a href="/waves">Waves</a> <a href="/misses">Misses</a> <a href="/how">How it works</a> <a href="/own">Your own times</a> <a href="/privacy">Privacy</a></p></div><div className="right"><p>The recorded source is usually an earthquake’s centre, and a big quake can break along hundreds of kilometres. So I say “distance from the recorded source”.</p><p>Arrival times: NCEI/WDS Global Historical Tsunami Database, NOAA, <a href="https://doi.org/10.7289/V5PN93H7">doi:10.7289/V5PN93H7</a>. Sea floor and mountains: ETOPO 2022, NOAA, <a href="https://doi.org/10.25921/fd45-gt74">doi:10.25921/fd45-gt74</a>. Land colour: Blue Marble Next Generation, NASA Earth Observatory.</p></div></div></footer>
    </App>
  );
}
