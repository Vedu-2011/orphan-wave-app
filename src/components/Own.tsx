"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LONGEST, TOO_LONG } from "../../cli/lib";
import { clock, type Solved } from "../../cli/solve";
import type { OwnAsk, OwnTell } from "../own/worker";
import { late, report } from "../own/report";
import { StillGlobe } from "./MissGlobe";
import { placeName } from "./words";

type Example = { name: string; day: string; csv: string; note?: string };
type Answer = { solved: Solved; depth: Uint16Array; csv: string; day: string; note?: string };
const SHAPE = "gauge,latitude,longitude,time\nSitka,57.05,-135.34,174\nHonolulu,21.31,-157.87,274";

export function Own({ examples, linked }: { examples: Example[]; /** Waves another page opens here by number: /own?wave=2129. Their clocks are as listed, so no question about midnight. */ linked: Record<string, Example> }) {
  const [csv, setCsv] = useState(""), [day, setDay] = useState(""), [step, setStep] = useState(""), [oops, setOops] = useState(""), [ask, setAsk] = useState<{ message: string; yes: string; no: string } | null>(null), [answer, setAnswer] = useState<Answer | null>(null);
  const worker = useRef<Worker | null>(null), title = useRef<HTMLHeadingElement>(null), picker = useRef<HTMLInputElement>(null), list = useRef<HTMLTextAreaElement>(null), question = useRef<HTMLParagraphElement>(null), go = useRef<HTMLButtonElement>(null), progress = useRef<HTMLParagraphElement>(null);
  const awake = useSyncExternalStore(() => () => {}, () => true, () => false), busy = !awake || !!step; // on a slow line, no button should take a tap and do nothing
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => { if (answer) { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: "start" }); } }, [answer]);

  useEffect(() => { if (ask) question.current?.focus(); }, [ask]);

  /** Once the list is yours, a reload should not bring the linked wave back over it. */
  const unlink = () => { if (location.search) history.replaceState(history.state, "", location.pathname); };
  const change = (to: { csv?: string; day?: string }) => { unlink(); stop(); setOops(""); setAsk(null); setAnswer(null); if (to.csv !== undefined) setCsv(to.csv); if (to.day !== undefined) setDay(to.day); };
  /** A run can be stopped at any time. The next one starts a fresh worker. */
  function stop() { if (step) { worker.current?.terminate(); worker.current = null; setStep(""); } }
  function find(text = csv, on = day, timesOk = false) {
    const note = [...examples, ...Object.values(linked)].find((x) => x.csv === text)?.note;
    const failed = () => { worker.current?.terminate(); worker.current = null; setStep(""); setOops("The sea map did not load. Check your connection and try again."); };
    setOops(""); setAsk(null); setAnswer(null); setStep("Reading your list");
    try { worker.current ??= new Worker(new URL("../own/worker.ts", import.meta.url), { type: "module" }); } catch { return failed(); }
    worker.current.onerror = failed;
    worker.current.onmessage = ({ data: m }: MessageEvent<OwnTell>) => {
      if (m.type === "step") return setStep(m.text);
      if (m.type === "failed") return failed();
      setStep("");
      if (m.type === "oops") { if (m.ask) setAsk({ message: m.message, ...m.ask }); else setOops(m.message); } else setAnswer({ solved: m.solved, depth: m.depth, csv: text, day: on, note });
    };
    worker.current.postMessage({ base: new URL("/", document.baseURI).href, csv: text, day: on, timesOk } satisfies OwnAsk);
  }
  const open = useRef(() => {});
  useEffect(() => { open.current = () => { const id = new URLSearchParams(location.search).get("wave") ?? "", x = Object.hasOwn(linked, id) ? linked[id] : undefined; if (x) { setCsv(x.csv); setDay(x.day); find(x.csv, x.day, true); } }; });
  useEffect(() => { const t = setTimeout(() => open.current()); return () => clearTimeout(t); }, []);
  function save(a: Answer) {
    const url = URL.createObjectURL(new Blob([report(a.solved, a.depth, a.csv, a.day, new Date())], { type: "text/html" })), link = document.createElement("a");
    link.href = url; link.download = `orphan-wave-report-${a.solved.zero === null ? a.day : new Date(a.solved.zero).toISOString().slice(0, 10)}.html`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  const s = answer?.solved;
  return (
    <>
      <section><form className="own" onSubmit={(e) => { e.preventDefault(); find(); }}>
        <div className="row">
          {examples.map((x) => <button key={x.name} type="button" disabled={busy} onClick={() => { unlink(); setCsv(x.csv); setDay(x.day); find(x.csv, x.day); }}>Try {x.name}</button>)}
          <button type="button" disabled={busy} onClick={() => picker.current?.click()}>Open a CSV file</button>
          <input ref={picker} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f && f.size > LONGEST) { change({}); setOops(TOO_LONG); } else if (f) f.text().then((t) => change({ csv: t }), () => { change({}); setOops("I can’t read that file."); }); }} />
        </div>
        <div className="desk grid top-up"><div className="left">
        <label htmlFor="times">Gauge times, one gauge on each line</label>
        <textarea ref={list} id="times" rows={9} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={csv} placeholder={SHAPE} aria-describedby="shape" onChange={(e) => change({ csv: e.target.value })} />
        <label htmlFor="day">Day of the wave (not needed if your times are dates)</label>
        <input id="day" type="date" value={day} onChange={(e) => change({ day: e.target.value })} />
        <div className="row">
          <button ref={go} className="main" disabled={busy}>Find where it started</button>
          {step && <button type="button" onClick={() => { stop(); requestAnimationFrame(() => go.current?.focus()); }}>Stop</button>}
        </div>
        <p role="status" ref={progress} tabIndex={-1} className="step">{step}</p>
        {oops && <p role="alert" className="note">{oops}</p>}
        {ask && (
          <div role="group" aria-labelledby="ask">
            <p id="ask" ref={question} tabIndex={-1} className="note">{ask.message}</p>
            <div className="row">
              <button type="button" onClick={() => { find(csv, day, true); progress.current?.focus(); /* this button is about to go */ }}>{ask.yes}</button>
              <button type="button" onClick={() => { setAsk(null); list.current?.focus(); }}>{ask.no}</button>
            </div>
          </div>)}
        </div>
        <div className="help right" id="shape">
          <h2>What to paste</h2>
          <p><b>First line.</b> gauge,latitude,longitude,time</p>
          <p><b>Places.</b> West and south are minus.</p>
          <p><b>Times.</b> Minutes (174), hours and minutes (2:54) or UTC dates (1946-04-01T15:23Z). Any shared zero works.</p>
          <p><b>Past midnight, keep counting.</b> 0:10 the next day is 24:10.</p>
          <p><b>It stays with you.</b> Nothing you paste leaves your browser.</p>
        </div></div>
      </form></section>
      {answer && s && (
        <section className="result" aria-labelledby="answer">
          <div className="grid top-up"><div className="left">
          <h2 id="answer" ref={title} tabIndex={-1}>{s.title}</h2>
          {answer.note && <p className="note">{answer.note}</p>}
          {s.lines.filter((l) => !l.startsWith("A pin can still")).map((l) => <p key={l}>{l}</p>)}
          <p><button className="main" onClick={() => save(answer)}>Save the report</button></p>
          </div><div className="right">
          <StillGlobe depth={answer.depth} pin={s.found.answered ? s.found.pin : null} at={s.found.pin} patch={s.found.patch} gauges={s.rows.map((r) => ({ lat: r.lat, lon: r.lon, label: placeName(r.gauge) || r.gauge }))} label={`Globe. ${s.title}. The pale glow marks the places that fit almost as well.`} />
          <p className="key">{s.found.answered && <span className="k-pin">best spot</span>}<span className="k-patch">fits almost as well</span><span className="k-gauge">your gauges</span></p>
          </div></div>
          <div className="grid top-up"><div className="left">
          <h3>Is one clock wrong?</h3>
          <p>Each gauge against the start time I worked out{s.found.answered ? "" : " at my best single spot, which is not an answer"}. A big number can be a typing slip, a bad clock, or my spot being wrong.</p>
          </div>
          <div className="right"><table>
            <caption className="hush">How late or early each gauge is</caption>
            <thead><tr><th scope="col">Gauge</th><th scope="col">Time</th><th scope="col">Against the rest</th></tr></thead>
            <tbody>{s.rows.map((r, i) => <tr key={i}><th scope="row">{r.gauge}</th><td>{clock(r.hours, s.zero)}</td><td className="mine">{late(s.off[i]!)}</td></tr>)}</tbody>
          </table></div></div>
        </section>)}
    </>
  );
}
