import { fresh } from "../data/read";
import score from "../../public/data/score.json";
import { Dots, type Dot } from "./Dots";
import { eventDate, km, wavePlace } from "./words";
import type { EventFile } from "../engine/messages";

/** Many places repeat, so a dot is named by its date too. */
const dated = (e: EventFile) => `${wavePlace(e)}, ${eventDate(e)}`;

const LOW = 10, HIGH = 20000, TICKS = [10, 100, 1000, 10000];
/** Misses run from 19 km to 15,697 km, so each step along the scale is ten times the last. */
export const along = (n: number) => Math.log(Math.max(LOW, n) / LOW) / Math.log(HIGH / LOW);
const tick = (n: number) => n.toLocaleString("en-US");

const WAYS = [
  { key: "missKm", name: "This app", mid: score.medianKm, far: score.over1000 },
  { key: "firstGaugeKm", name: "Guess the first gauge", mid: score.firstGaugeKm, far: score.firstOver1000 },
  { key: "flatKm", name: "Pretend the sea is flat", mid: score.flatKm, far: score.flatOver1000 },
] as const;

/** Dots that would overlap are stacked into lanes. Spaces are measured on a phone-sized row. */
function lanes(values: number[]) {
  const ends: number[] = [], out = new Array<number>(values.length);
  values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]).forEach(([v, i]) => {
    let l = ends.findIndex((e) => v - e > 0.034); if (l < 0) l = ends.length;
    ends[l] = v; out[i] = l;
  });
  return { of: out, n: ends.length };
}
export function ThreeWays() {
  return (
    <figure className="ways">
      <figcaption>Each dot is one of the {score.events} test waves. Farther right is a bigger miss, and the bar marks the middle wave. The same numbers are in <a href="/waves">a table</a>.</figcaption>
      {WAYS.map((w) => {
        const xs = fresh.map((e) => along(e.result[w.key])), l = lanes(xs);
        const dots: Dot[] = fresh.map((e, i) => ({ id: e.id, x: xs[i]!, y: (l.of[i]! + 0.7) / (Math.max(l.n, 7) + 0.4), km: e.result[w.key], text: `${dated(e)}: ${km(e.result[w.key])}`, to: `/?wave=${e.id}` }));
        return (
          <div key={w.key} className={w.key === "missKm" ? "way mine" : "way"}>
            <h3>{w.name} <b>{km(w.mid)}</b></h3>
            <Dots className="strip" dots={dots} label={`${w.name}: middle miss ${km(w.mid)}. ${w.far} of ${score.events} misses were over 1,000 km.`}>
              {TICKS.map((t) => <u key={t} style={{ left: `${along(t) * 100}%` }} />)}
              <s style={{ left: `${along(w.mid) * 100}%` }} />
            </Dots>
          </div>
        );
      })}
      <div className="axis" aria-hidden="true">{TICKS.map((t) => <span key={t} style={{ left: `${along(t) * 100}%` }}>{tick(t)}{t === 10000 ? " km" : ""}</span>)}</div>
    </figure>
  );
}
export function FarFromGauges() {
  const dots: Dot[] = fresh.map((e) => ({ id: e.id, x: along(e.result.nearestGaugeKm), y: along(e.result.missKm), km: e.result.missKm, hollow: !e.result.answered, to: `/?wave=${e.id}`,
    text: `${dated(e)}: ${km(e.result.missKm)} off, nearest gauge ${km(e.result.nearestGaugeKm)} away` }));
  return (
    <figure className="far mine">
      <figcaption>Up is a bigger miss. Right is a longer way to the nearest gauge I used. Filled dots are the {score.answered} waves the app answered. Every miss is also in <a href="/waves">a table</a>.</figcaption>
      <Dots className="square" dots={dots} label={`${score.events} test waves. With a gauge within 300 km the middle miss was ${km(score.nearGauge.medianKm)}. Farther away it was ${km(score.farFromGauge.medianKm)}.`}>
        {TICKS.map((t) => <u key={t} style={{ left: `${along(t) * 100}%` }} />)}
        {TICKS.map((t) => <em key={t} style={{ bottom: `${along(t) * 100}%` }}>{t === 10000 ? "10,000 km off" : tick(t)}</em>)}
      </Dots>
      <div className="axis" aria-hidden="true">{TICKS.map((t) => <span key={t} style={{ left: `${along(t) * 100}%` }}>{tick(t)}{t === 10000 ? " km" : ""}</span>)}</div>
      <p className="under" aria-hidden="true">from the recorded source to the nearest gauge</p>
    </figure>
  );
}
