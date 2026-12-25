import { Page } from "@/components/frame";
import { eventDate, GROUPS, km, wavePlace } from "@/components/words";
import { events } from "@/data/read";
import { about } from "../about";

export const metadata = about("/waves", "Every wave, with its miss", `All ${events.length} old tsunamis I ran, with how far each pin landed from the recorded source.`);
/** The longest bar is the worst miss of all 163, so every bar on the page is on one scale. */
const most = Math.max(...events.map((e) => e.result.missKm));
const ORDER = [
  ["fresh", "I scored these once, after the rule was fixed. Only these count."],
  ["seen", "I had looked at these before the rule was final, so they are not a fair test."],
  ["practice", "I chose the rule with these. It ought to do well here."],
] as const;

export default function Waves() {
  return (
    <Page here="/waves" title="Every wave, with its miss" art={5413} open={<><p>Pick any of the {events.length} waves to run it. Each number is the distance from the recorded source. A star means the app says “Can’t tell”, so the number is its best single spot. Dates are UTC, as in NOAA’s list, so they can be a day off the local date.</p><p>NOAA has no sure source for some waves. <a href="/orphans">See the five I could try</a>.</p></>}>
      {ORDER.map(([group, line]) => {
        const rows = events.filter((e) => e.group === group).sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day);
        const table = (
            <table className="list">
              <caption className="hush">{GROUPS[group].title}: distance from the recorded source, three ways</caption>
              <thead><tr><th scope="col">Wave</th><th scope="col">This app</th><th scope="col">First gauge</th><th scope="col">Flat sea</th></tr></thead>
              <tbody>{rows.map((e) => (
                <tr key={e.id}>
                  <th scope="row"><a href={`/?wave=${e.id}`}>{wavePlace(e)}</a><span>{eventDate(e)}<i>, </i><em>{e.gauges.length}{"\u00a0"}gauges</em></span><s aria-hidden="true"><u style={{ width: `${(e.result.missKm / most) * 100}%` }} /></s></th>
                  <td className="mine">{km(e.result.missKm)}{!e.result.answered && <><span aria-hidden="true">*</span><span className="hush"> can’t tell</span></>}</td>
                  <td>{km(e.result.firstGaugeKm)}</td><td>{km(e.result.flatKm)}</td>
                </tr>))}
              </tbody>
            </table>);
        return (
          <section key={group} id={group}>
            <div className="grid"><h2 className="left">{GROUPS[group].title}</h2>
            <p className="right">{rows.length} waves. {line}{group === "fresh" && " The longer the red bar, the bigger my miss."}</p></div>
            {group === "fresh" ? table : <details><summary>Show these {rows.length}</summary>{table}</details>}
          </section>
        );
      })}
    </Page>
  );
}
