import { Page } from "@/components/frame";
import { eventName, km, placeName } from "@/components/words";
import { events, waveOf } from "@/data/read";
import w from "@/data/worked.json";
import { about } from "../about";
import settings from "../../../public/data/settings.json";

export const metadata = about("/how", "Check it by hand", "Work one old tsunami backwards with a calculator. Depth gives the speed, speed gives the trip, and the trip gives the start.");
const wave = waveOf(w.id), yap = w.gauges[1]!, leg = yap.rows[0]!, ms = Math.sqrt(9.81 * leg.depth);
const late = (n: number) => (n === 0 ? "0" : `${n > 0 ? "+" : "−"}${Math.abs(n)}`);
const short = (raw: string) => placeName(raw).replace(" Island", "");

export default function How() {
  return (
    <Page here="/how" title="Check it by hand" art={2398} open={<p>You need a calculator and two minutes. The wave is {eventName(wave)}, one of the test waves.</p>}>
      <section><div className="grid"><div className="left">
      <h2>Depth sets the speed</h2>
      <p>g is gravity, 9.81. Take water {leg.depth.toLocaleString("en-US")} m deep. 9.81 × {leg.depth} is {Math.round(9.81 * leg.depth).toLocaleString("en-US")}, and its square root is {ms.toFixed(1)}. So the wave moves at {ms.toFixed(1)} metres a second. Times 3.6, that is {leg.kmh} km an hour.</p>
      <p>This works because a tsunami is far longer than the sea is deep, often more than 100 km from crest to crest.</p>
      </div><div className="sum right">
      <p className="formula">speed = √(g × depth)</p>
      <p className="formula">√(9.81 × {leg.depth.toLocaleString("en-US")}) = <b>{ms.toFixed(1)} m/s</b></p>
      <p className="formula">{ms.toFixed(1)} × 3.6 = <b>{leg.kmh} km/h</b></p>
      </div></div></section>
      <section><div className="grid"><div className="left">
      <h2>Speed gives the trip</h2>
      <p>Yap Island is {km(yap.rows.reduce((a, r) => a + r.km, 0))} from the recorded source. I cut the straight line into five equal legs and read the mean depth of each off my sea map.</p>
      <p>That adds up to <b>{yap.minutes} minutes</b>. The app gets {yap.app}, because it steps from square to square on a map with squares about 18 km wide, and bends around land.</p>
      </div>
      <div className="right sum"><table>
        <caption className="hush">The trip from the recorded source to Yap, leg by leg</caption>
        <thead><tr><th scope="col">Leg</th><th scope="col">Depth</th><th scope="col">Speed</th><th scope="col">Time</th></tr></thead>
        <tbody>{yap.rows.map((r, i) => <tr key={i}><th scope="row">{r.km} km</th><td>{r.depth.toLocaleString("en-US")} m</td><td>{r.kmh} km/h</td><td>{r.minutes} min</td></tr>)}</tbody>
      </table><p className="total"><span>All five legs</span> <b>{yap.minutes} min</b></p></div>
      </div></section>
      <section><div className="grid"><div className="left">
      <h2>The trip gives the start</h2>
      <p>Yap’s gauge saw the wave {yap.clock} minutes after the quake. Take away the {yap.minutes}-minute trip and the wave left at minute {yap.clock - yap.minutes}. Do that for all four gauges, and then for a wrong spot on the equator at 155° east. For the wrong spot I used the app’s own trip times, to save you the sums.</p>
      <p>From the recorded source, three of the four gauges agree to within {spread()} minutes. From the wrong spot they are all over the place. Amami’s clock is about 100 minutes late. That is why I use the middle clock and not the average, which one bad clock can drag off.</p>
      </div>
      <div className="right sum"><table>
        <caption className="hush">When each gauge says the wave left, in minutes after the quake</caption>
        <thead><tr><th scope="col">Gauge</th><th scope="col">Clock</th><th scope="col">Trip</th><th scope="col">Left at</th><th scope="col">From the wrong spot</th></tr></thead>
        <tbody>{w.gauges.map((g) => <tr key={g.place}><th scope="row">{short(g.place)}</th><td>{g.clock}</td><td>{g.minutes}</td><td className="mine">{late(g.clock - g.minutes)}</td><td>{late(g.clock - g.elsewhere)}</td></tr>)}</tbody>
      </table></div>
      </div></section>
      <section className="tint"><div className="grid middle">
      <div className="left"><h2>Then do it everywhere</h2>
      <p>The app does this for every sea square on a 300 by 720 map. For each square it takes the middle start time and measures how far the gauges are from it. Near gauges count more, because a long trip has more room for error. The pin is the square where they disagree least.</p>
      <p>It never uses the time of the quake. Only the gaps between the clocks matter.</p>
      <p>On the globe, the edge of the wave is where the app’s own times put it. The moving water, the height of the wave and the foam are a picture, not data.</p>
      </div>
      <img className="right shot" src="/look/how/back.webp" alt="" width={1100} height={1100} loading="lazy" decoding="async" />
      <div className="after"><div><h2>When it says “Can’t tell”</h2>
      <p>It refuses if there are fewer than {settings.min_gauges} gauges, if squares up to {settings.max_patch_km} km away fit almost as well, or if the clocks still disagree by more than {settings.max_disagree_min} minutes. I set those limits before scoring. <a href="/misses">They don’t catch every bad pin</a>.</p>
      </div>
      <div><h2>Is this new?</h2>
      <p>No. Running arrival times backwards is decades old. What I built is a version anyone can run on {events.length} real waves in a browser, with every miss left in.</p>
      </div>
      <div><h2>Run your own wave</h2>
      <p><a href="/own">Paste your own gauge times</a> and get a spot, or “Can’t tell”, with a report to save. The code also has a command-line tool that reads the same list. Both use the solver on this site, with the limits and sea map behind the scores.</p>
      </div></div></div></section>
    </Page>
  );
}
function spread() { const s = w.gauges.filter((g) => !g.place.startsWith("AMAMI")).map((g) => g.clock - g.minutes); return Math.max(...s) - Math.min(...s); }
