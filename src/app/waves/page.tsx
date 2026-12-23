import type { Metadata } from "next";
import { Page } from "@/components/frame";
import { eventDate, GROUPS, km, wavePlace } from "@/components/words";
import { events } from "@/data/read";

export const metadata: Metadata = { title: "Every wave, with its miss | Orphan Wave" };
const ORDER = [
  ["fresh", "I scored these once, after the rule was fixed. Only these count."],
  ["seen", "I had looked at these before the rule was final, so they are not a fair test."],
  ["practice", "I chose the rule with these. It ought to do well here."],
] as const;

export default function Waves() {
  return (
    <Page here="/waves" title="Every wave, with its miss">
      <p>Pick any of the {events.length} waves to run it. Each number is the distance from the recorded source. A star means the app says “Can’t tell”, so the number is its best single spot.</p>
      {ORDER.map(([group, line]) => {
        const rows = events.filter((e) => e.group === group).sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day);
        return (
          <section key={group} id={group}>
            <h2>{GROUPS[group].title}</h2>
            <p>{rows.length} waves. {line}</p>
            <table>
              <caption className="hush">{GROUPS[group].title}: distance from the recorded source, three ways</caption>
              <thead><tr><th scope="col">Wave</th><th scope="col">This app</th><th scope="col">First gauge</th><th scope="col">Flat sea</th></tr></thead>
              <tbody>{rows.map((e) => (
                <tr key={e.id}>
                  <th scope="row"><a href={`/?wave=${e.id}`}>{wavePlace(e)}</a><span>{eventDate(e)}, {e.gauges.length}{"\u00a0"}gauges</span></th>
                  <td className="mine">{km(e.result.missKm)}{!e.result.answered && <><span aria-hidden="true">*</span><span className="hush"> can’t tell</span></>}</td>
                  <td>{km(e.result.firstGaugeKm)}</td><td>{km(e.result.flatKm)}</td>
                </tr>))}
              </tbody>
            </table>
          </section>
        );
      })}
    </Page>
  );
}
