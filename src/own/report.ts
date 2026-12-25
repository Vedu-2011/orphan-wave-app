import { safe, svg, WARNING } from "../../cli/lib";
import { clock, type Solved } from "../../cli/solve";
import broken from "../../open-data/story/broken-clock.json";
import score from "../../public/data/score.json";

export const late = (n: number) => (n === 0 ? "on time" : `${Math.abs(n) < 100 ? `${Math.abs(n)} min` : `${Math.floor(Math.abs(n) / 60)} h ${Math.abs(n) % 60} min`} ${n > 0 ? "late" : "early"}`);
export const NOT_A_WARNING = "This is not a warning tool. It works on past waves only, and nobody should decide what to do in an emergency from it.";
export const LIMITS = [
  `On my ${score.events} test waves the middle miss was ${Math.round(score.medianKm)} km from the recorded source, and ${score.over1000} waves were more than 1,000 km off. That counts the waves where the app said “Can’t tell”.`,
  "An answer is not proof. “Can’t tell” is a poor judge: it refused good pins and let a very bad one through.",
  "It does best with a gauge near the start. With every gauge on one coast it can be thousands of kilometres off.",
  `One wrong clock can move the pin a long way. With one clock 3 hours late, the pin moved more than 1,000 km in ${broken.moved_over_1000_pct}% of ${broken.runs} tries.`,
  "The pin lands on a half-degree square, about 55 km from north to south. Small bays and harbours are not on the map.",
];

/** One file that opens in any browser and prints: what went in, what came out, and how far to trust it. It may be sent to other people, so it can run no script and fetch nothing. */
export function report(s: Solved, depth: ArrayLike<number>, csv: string, day: string, made: Date) {
  const { rows, zero, found, title, lines, off } = s, when = zero === null ? `Day of the wave, as typed in by the person who made this: ${day}` : `First arrival on the list: ${clock(0, zero)}`;
  const row = (cells: string[], tag = "td") => `<tr>${cells.map((c) => `<${tag}>${safe(c)}</${tag}>`).join("")}</tr>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title)} | Orphan Wave report</title>
<style>body{font:16px/1.5 "Schibsted Grotesk",Helvetica,Arial,sans-serif;color:#2a1b16;background:#fff;max-width:860px;margin:0 auto;padding:32px 20px}h1{font-size:34px;line-height:1.1;margin:0 0 12px}h2{font-size:22px;margin:36px 0 8px}p{margin:8px 0}.stop{background:#ffd9bf;padding:12px 16px;border-radius:8px;font-weight:600}svg{display:block;width:100%;height:auto;margin-top:20px;border-radius:8px}.wide{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 14px 6px 0;vertical-align:top}tr:nth-child(even) td{background:#fbf1e6}pre{background:#fbf1e6;padding:14px;border-radius:8px;overflow-x:auto;font-size:13px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}@media print{body{padding:0}pre{white-space:pre-wrap}}</style></head><body><main>
<h1>${safe(title)}</h1>
<p>${safe(when)}. Report made ${made.toISOString().slice(0, 10)} with Orphan Wave, from ${rows.length} gauge ${rows.length === 1 ? "time" : "times"}.</p>
<p class="stop">${NOT_A_WARNING} ${WARNING}</p>
${lines.map((l) => `<p>${safe(l)}</p>`).join("\n")}
${svg(depth, rows, found, title)}
<h2>What went in</h2>
<p>The last column compares each gauge with the start time I worked out at ${found.answered ? "the pin" : "the best single spot, which is not an answer"}. A big number can mean a typing slip, a bad clock, or a wrong spot.</p>
<div class="wide" tabindex="0" role="region" aria-label="Gauge table"><table><thead>${row(["Gauge", "Latitude", "Longitude", "Time", "Against the rest"], "th")}</thead><tbody>
${rows.map((r, i) => row([r.gauge, String(r.lat), String(r.lon), clock(r.hours, zero), late(off[i]!)])).join("\n")}
</tbody></table></div>
<h2>How far to trust it</h2>
<ul>${LIMITS.map((l) => `<li>${safe(l)}</li>`).join("")}</ul>
<h2>How it works</h2>
<p>A long wave moves at √(9.81 × depth). For every sea square on a 300 by 720 map, each gauge’s time minus the trip gives a start time. The best spot is the square where the gauges disagree least. This is a decades-old method. Sea depth: NOAA ETOPO 2022, doi:10.25921/fd45-gt74.</p>
<h2>The list as I got it</h2>
<pre tabindex="0">${safe(csv.trim().replace(/\r\n?/g, "\n"))}</pre>
</main></body></html>
`;
}
