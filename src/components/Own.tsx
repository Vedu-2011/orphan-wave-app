"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { clock, type Solved } from "../../cli/solve";
import type { OwnAsk, OwnTell } from "../own/worker";
import { late, report } from "../own/report";
import { StillGlobe } from "./MissGlobe";
import { placeName } from "./words";

type Example = { name: string; day: string; csv: string; note?: string };
type Answer = { solved: Solved; depth: Uint16Array; csv: string; day: string; note?: string };
const SHAPE = "gauge,latitude,longitude,time\nSitka,57.05,-135.34,174\nHonolulu,21.31,-157.87,274";

export function Own({ examples }: { examples: Example[] }) {
  const [csv, setCsv] = useState(""), [day, setDay] = useState(""), [step, setStep] = useState(""), [oops, setOops] = useState(""), [answer, setAnswer] = useState<Answer | null>(null);
  const worker = useRef<Worker | null>(null), title = useRef<HTMLHeadingElement>(null), picker = useRef<HTMLInputElement>(null), go = useRef<HTMLButtonElement>(null);
  const awake = useSyncExternalStore(() => () => {}, () => true, () => false), busy = !awake || !!step; // on a slow line, no button should take a tap and do nothing
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => { if (answer) { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: "start" }); } }, [answer]);

  const change = (to: { csv?: string; day?: string }) => { stop(); setOops(""); setAnswer(null); if (to.csv !== undefined) setCsv(to.csv); if (to.day !== undefined) setDay(to.day); };
  /** A run can be stopped at any time. The next one starts a fresh worker. */
  function stop() { if (step) { worker.current?.terminate(); worker.current = null; setStep(""); } }
  function find(text = csv, on = day) {
    const note = examples.find((x) => x.csv === text)?.note;
    const failed = () => { worker.current?.terminate(); worker.current = null; setStep(""); setOops("The sea map did not load. Check your connection and try again."); };
    setOops(""); setAnswer(null); setStep("Reading your list");
    try { worker.current ??= new Worker(new URL("../own/worker.ts", import.meta.url), { type: "module" }); } catch { return failed(); }
    worker.current.onerror = failed;
    worker.current.onmessage = ({ data: m }: MessageEvent<OwnTell>) => {
      if (m.type === "step") return setStep(m.text);
      if (m.type === "failed") return failed();
      setStep("");
      if (m.type === "oops") setOops(m.message); else setAnswer({ solved: m.solved, depth: m.depth, csv: text, day: on, note });
    };
    worker.current.postMessage({ base: new URL("/", document.baseURI).href, csv: text, day: on } satisfies OwnAsk);
  }
  function save(a: Answer) {
    const url = URL.createObjectURL(new Blob([report(a.solved, a.depth, a.csv, a.day, new Date())], { type: "text/html" })), link = document.createElement("a");
    link.href = url; link.download = `orphan-wave-report-${a.solved.zero === null ? a.day : new Date(a.solved.zero).toISOString().slice(0, 10)}.html`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  const s = answer?.solved;
  return (
    <>
      <form className="own" onSubmit={(e) => { e.preventDefault(); find(); }}>
        <div className="row">
          {examples.map((x) => <button key={x.name} type="button" disabled={busy} onClick={() => { setCsv(x.csv); setDay(x.day); find(x.csv, x.day); }}>Try {x.name}</button>)}
          <button type="button" disabled={busy} onClick={() => picker.current?.click()}>Open a CSV file</button>
          <input ref={picker} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) f.text().then((t) => change({ csv: t }), () => setOops("I can’t read that file.")); }} />
        </div>
        <label htmlFor="day">Day of the wave (not needed if your times are dates)</label>
        <input id="day" type="date" value={day} onChange={(e) => change({ day: e.target.value })} />
        <label htmlFor="times">Gauge times, one gauge on each line</label>
        <textarea id="times" rows={9} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={csv} placeholder={SHAPE} aria-describedby="shape" onChange={(e) => change({ csv: e.target.value })} />
        <p id="shape">First line: gauge,latitude,longitude,time. West and south are minus. Times can be minutes (174), hours and minutes (2:54) or UTC dates (1946-04-01T15:23Z). Any shared zero works. Nothing you paste leaves your browser.</p>
        <div className="row">
          <button ref={go} className="main" disabled={busy}>Find where it started</button>
          {step && <button type="button" onClick={() => { stop(); requestAnimationFrame(() => go.current?.focus()); }}>Stop</button>}
        </div>
        <p role="status" className="step">{step}</p>
        {oops && <p role="alert" className="note">{oops}</p>}
      </form>
      {answer && s && (
        <section className="result" aria-labelledby="answer">
          <h2 id="answer" ref={title} tabIndex={-1}>{s.title}</h2>
          {answer.note && <p className="note">{answer.note}</p>}
          {s.lines.filter((l) => !l.startsWith("A pin can still")).map((l) => <p key={l}>{l}</p>)}
          <p><button className="main" onClick={() => save(answer)}>Save the report</button></p>
          <StillGlobe depth={answer.depth} pin={s.found.answered ? s.found.pin : null} at={s.found.pin} patch={s.found.patch} gauges={s.rows.map((r) => ({ lat: r.lat, lon: r.lon, label: placeName(r.gauge) || r.gauge }))} label={`Globe. ${s.title}. Pink squares fit almost as well.`} />
          <p className="key">{s.found.answered && <span className="k-pin">best spot</span>}<span className="k-patch">fits almost as well</span><span className="k-gauge">your gauges</span></p>
          <h3>Is one clock wrong?</h3>
          <p>Each gauge against the start time I worked out{s.found.answered ? "" : " at my best single spot, which is not an answer"}. A big number can be a typing slip, a bad clock, or my spot being wrong.</p>
          <table>
            <caption className="hush">How late or early each gauge is</caption>
            <thead><tr><th scope="col">Gauge</th><th scope="col">Time</th><th scope="col">Against the rest</th></tr></thead>
            <tbody>{s.rows.map((r, i) => <tr key={i}><th scope="row">{r.gauge}</th><td>{clock(r.hours, s.zero)}</td><td className="mine">{late(s.off[i]!)}</td></tr>)}</tbody>
          </table>
        </section>)}
    </>
  );
}
