"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BROKEN_MIN } from "../engine/hide";
import { kmBetween } from "../engine/grid";
import type { Ask, EventFile, Solved, Tell } from "../engine/messages";
import type { Settings, Spot } from "../engine/types";
import { EMPTY, Globe, middleOf, type Mark, type Scene } from "./globe";
import score from "../../public/data/score.json";
import { eventName, gap, km, placeName, whyText } from "./words";

type Phase = "loading" | "ready" | "working" | "rings" | "done" | "pick" | "error";
type Result = Solved & { source: Spot; hidden: boolean };
const WARNING = "For past waves only. In a real event follow official warnings.";
const LAND_NOTE = "That spot is land. Tap the sea.";
const RING_MS = 4200, DROP_MS = 550;

const marks = (g: Solved["gauges"], broken: string | null): Mark[] => {
  const first = Math.min(...g.map((x) => x.hours));
  return [...g].sort((a, b) => a.hours - b.hours).map((x) => ({
    lat: x.lat, lon: x.lon, bad: x.place === broken,
    label: x.hours === first ? `${placeName(x.place)}: first` : `${placeName(x.place)}: +${gap(x.hours - first)}`,
  }));
};
const fromFile = (e: EventFile) => marks(e.gauges.map((g) => ({ ...g, hours: g.minutes / 60 })), null);

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), slot = useRef<HTMLDivElement>(null), stage = useRef<HTMLElement>(null);
  const globe = useRef<Globe | null>(null), scene = useRef<Scene>(EMPTY), facing = useRef<Spot>({ lat: 20, lon: -150 }), worker = useRef<Worker | null>(null);
  const turned = useRef(false), acted = useRef(false), main = useRef<HTMLButtonElement>(null);
  const frame = useRef(0), seed = useRef(1), waiting = useRef<Ask["type"]>("open");
  const [phase, setPhase] = useState<Phase>("loading");
  const [events, setEvents] = useState<EventFile[]>([]), [settings, setSettings] = useState<Settings | null>(null), [clockError, setClockError] = useState(0);
  const [event, setEvent] = useState<EventFile | null>(null), [result, setResult] = useState<Result | null>(null);
  const [step, setStep] = useState(""), [note, setNote] = useState(""), [hidden, setHidden] = useState<Spot | null>(null);
  const [clock, setClock] = useState("");
  const phaseNow = useRef(phase); phaseNow.current = phase;

  const ask = useCallback((m: Ask) => { if (m.type !== "prepare") waiting.current = m.type; worker.current?.postMessage(m); }, []);
  const draw = useCallback((change?: Partial<Scene>) => { if (change) scene.current = { ...scene.current, ...change }; globe.current?.draw(scene.current); }, []);
  const face = useCallback((at: Spot, rough = false) => { facing.current = { lat: at.lat, lon: ((((at.lon + 180) % 360) + 360) % 360) - 180 }; globe.current?.look(at, rough); }, []);
  const fit = useCallback(() => {
    const s = slot.current?.getBoundingClientRect(), box = stage.current?.getBoundingClientRect(), c = canvas.current;
    if (!s || !box || !c || !globe.current) return;
    const wide = box.width >= 900, radius = wide ? Math.min(s.width * 0.52, s.height * 0.5) : Math.min(s.width * 0.485, s.height * 0.5);
    globe.current.resize(box.width, box.height, s.left - box.left + s.width / 2, s.top - box.top + s.height / 2, Math.max(60, radius));
    scene.current = { ...scene.current, labels: true };
    draw();
  }, [draw]);

  /** Rings run back from every gauge on one shared clock, meet, then the pin drops. */
  const play = useCallback((r: Result) => {
    cancelAnimationFrame(frame.current);
    setResult(r);
    const last = Math.max(...r.gauges.map((g) => g.hours)), start = r.found?.startHours ?? 0, sure = r.found?.answered ?? false;
    const base: Partial<Scene> = { gauges: marks(r.gauges, r.broken), patch: null, pin: null, drop: 0, source: r.hidden ? r.source : null };
    const rings = (now: number) => r.gauges.map((g, i) => ({ trip: r.trips[i]!, hours: g.hours - now }));
    const end = (jump = false) => {
      if (jump) face(sure ? middleOf([r.found!.pin, r.source]) : r.source);
      draw({ ...base, rings: sure ? rings(start) : [], patch: r.found?.patch ?? null, pin: sure ? r.found!.pin : null, drop: 1, source: r.source });
      setClock(""); setPhase("done");
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return end(true);
    setPhase("rings"); turned.current = false;
    // Turn the globe so the answer, and the recorded source, end up in view.
    const from = facing.current, to = middleOf(sure ? [r.found!.pin, r.source, ...(kmBetween(r.found!.pin, r.source) < 3000 ? [middleOf(r.gauges)] : [])] : [r.source, middleOf(r.gauges)]);
    const swing = ((to.lon - from.lon + 540) % 360) - 180, turn = kmBetween(from, to) > 1500;
    let t0 = 0, said = "";
    const tick = (t: number) => {
      t0 ||= t;
      const k = Math.min(1, (t - t0) / RING_MS), now = last + (start - last) * (1 - (1 - k) ** 1.6);
      if (turn && !turned.current) { const q = k * k * (3 - 2 * k); face({ lat: from.lat + (to.lat - from.lat) * q, lon: from.lon + swing * q }, k < 1); }
      if (k < 1) {
        draw({ ...base, rings: rings(now) });
        const words = `${gap(last - now)} before the last gauge`;
        if (words !== said) setClock((said = words));
      } else {
        const d = Math.min(1, (t - t0 - RING_MS) / DROP_MS);
        if (d >= 1) return end();
        draw({ ...base, rings: sure ? rings(start) : [], patch: r.found?.patch ?? null, pin: sure ? r.found!.pin : null, drop: 1 - (1 - d) ** 3 });
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [draw, face]);

  const latest = useRef({ events, play }); latest.current = { events, play };
  useEffect(() => {
    let w: Worker;
    try { w = new Worker(new URL("../engine/worker.ts", import.meta.url), { type: "module" }); } catch { setPhase("error"); return; }
    worker.current = w;
    w.onerror = () => { setPhase("error"); };
    w.onmessage = ({ data: m }: MessageEvent<Tell>) => {
      if (m.type === "opened") {
        const first = m.events[0]!;
        setEvents(m.events); setSettings(m.settings); setEvent(first); setClockError(m.typicalClockErrorMin);
        globe.current = new Globe(canvas.current!, m.depth);
        scene.current = { ...EMPTY, labels: true, gauges: fromFile(first) };
        face(middleOf(first.gauges)); fit();
        setPhase("ready");
        w.postMessage({ type: "prepare", id: first.id } satisfies Ask);
      } else if (m.type === "event-solved") {
        const e = latest.current.events.find((x) => x.id === m.id)!;
        latest.current.play({ ...m, source: e.source, hidden: false });
      } else if (m.type === "hide-step") setStep(`Tracing back from gauge ${m.done} of ${m.of}`);
      else if (m.type === "hide-solved") latest.current.play({ ...m, hidden: true });
      else if (m.type === "not-sea") { setNote(m.cutOff ? "No gauge can hear that water. Tap the open sea." : LAND_NOTE); draw({ source: null }); setPhase("pick"); }
      else if (m.type === "failed" && m.during !== "prepare") {
        if (m.during === "open") setPhase("error");
        else if (m.during === "hide") { setNote("That one went wrong on my side. Try another spot."); draw({ source: null }); setPhase("pick"); }
        else { setNote("The gauge maps did not load. Check your connection and try again."); setPhase("ready"); }
      }
    };
    w.postMessage({ type: "open", base: new URL("data/", document.baseURI).href } satisfies Ask);
    const watch = new ResizeObserver(() => fit());
    if (stage.current) watch.observe(stage.current);
    if (slot.current) watch.observe(slot.current);
    void document.fonts?.ready.then(() => draw());
    return () => { w.terminate(); watch.disconnect(); cancelAnimationFrame(frame.current); };
  }, [draw, face, fit]);

  // The pressed button goes away, so hand keyboard focus to the next one.
  useEffect(() => {
    if (phase === "working") acted.current = true;
    if ((acted.current || phase === "pick") && document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [phase]);

  function find(e: EventFile) {
    cancelAnimationFrame(frame.current);
    setNote(""); setResult(null); setHidden(null); setStep("Fetching the gauge maps"); setPhase("working");
    if (e.id !== event?.id || hidden) face(middleOf(e.gauges));
    setEvent(e);
    draw({ ...EMPTY, labels: true, gauges: fromFile(e) });
    ask({ type: "event", id: e.id });
  }
  function startHide() {
    cancelAnimationFrame(frame.current);
    setNote(""); setResult(null); setPhase("pick");
    draw({ ...EMPTY, labels: true });
  }
  function hide(spot: Spot, broken = false, again = false) {
    if (!globe.current?.isSea(spot)) { setNote(globe.current?.onMap(spot) ? LAND_NOTE : "My map stops at 75 degrees north and south. Tap another sea."); return; }
    if (!broken && !again) seed.current = Math.floor(Math.random() * 1e6) + 1;
    setNote(""); setHidden(spot); setResult(null); setStep("Sending the wave out"); setPhase("working");
    draw({ ...EMPTY, labels: true, source: spot });
    ask({ type: "hide", spot, seed: seed.current, broken });
  }
  function anySpot() {
    for (let i = 0; i < 200; i++) {
      const p = { lat: Math.random() * 100 - 50, lon: Math.random() * 360 - 180 };
      if (globe.current?.isSea(p)) { face(p); return hide(p); }
    }
  }

  // Drag turns the globe. A tap that did not move picks a spot.
  const hold = useRef<{ x: number; y: number; at: Spot; moved: boolean } | null>(null), queued = useRef(0);
  const down = (e: React.PointerEvent) => { if (e.isPrimary && !e.button) hold.current = { x: e.clientX, y: e.clientY, at: facing.current, moved: false }; };
  const move = (e: React.PointerEvent) => {
    const h = hold.current, g = globe.current;
    if (!h || !g || !e.buttons) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y;
    if (!h.moved && Math.hypot(dx, dy) < 8) return;
    if (!h.moved) { h.moved = turned.current = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); }
    const turn = 60 / g.radius;
    face({ lat: Math.max(-70, Math.min(70, h.at.lat + dy * turn)), lon: h.at.lon - dx * turn }, true);
    cancelAnimationFrame(queued.current); queued.current = requestAnimationFrame(() => draw());
  };
  const up = (e: React.PointerEvent) => {
    const h = hold.current, g = globe.current; hold.current = null;
    if (!h || !g) return;
    if (h.moved) { cancelAnimationFrame(queued.current); face(facing.current); return draw(); }
    if (phaseNow.current !== "pick") return;
    const box = canvas.current!.getBoundingClientRect(), p = g.place(e.clientX - box.left, e.clientY - box.top);
    if (p) hide(p);
  };
  const drop = () => { if (hold.current?.moved) { face(facing.current); draw(); } hold.current = null; };

  const found = result?.found ?? null, sure = found?.answered ?? false;
  const miss = result && found ? kmBetween(found.pin, result.source) : null;
  const busy = phase === "working" || phase === "rings", spotWord = result?.hidden ? "where you hid it" : "the recorded source";

  return (
    <main>
      <section ref={stage} className="stage" data-phase={phase} data-answered={phase === "done" ? String(sure) : undefined}>
        <canvas ref={canvas} role="img" className={phase === "pick" ? "picking" : ""} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={drop}
          aria-label={result && phase === "done" ? `Globe. ${sure ? `The pin is ${km(miss!)} from ${spotWord}.` : "The app can't tell where this wave began."}` : "Globe of the sea floor with tide gauges marked."} />
        <header className="name">Orphan Wave</header>
        <div className="say" aria-live="polite">
          {phase === "done" && result ? (
            sure ? <>
              <h1 className="answer"><span className="figure">{km(miss!)}</span> from {spotWord}</h1>
              <p>{result.hidden
                ? `Found from ${result.gauges.length} clocks alone, each a little wrong.`
                : miss! > 1000 ? `This one fooled me. ${result.gauges.length} clocks pointed to the wrong place. A guess at the first gauge is ${km(event!.result.firstGaugeKm)} off.`
                : `Found from ${result.gauges.length} arrival times alone. A guess at the first gauge is ${km(event!.result.firstGaugeKm)} off.`}</p>
            </> : <>
              <h1 className="answer"><span className="figure">Can’t tell</span></h1>
              <p>{whyText(found, settings!)}{miss !== null && ` So I don’t pin it. My best single spot was ${km(miss)} from ${spotWord}.`}</p>
            </>
          ) : phase === "pick" ? <h1>Tap any sea to hide a wave.</h1>
            : phase === "error" ? <><h1>The map did not load.</h1><p>Check your connection, then reload the page.</p></>
            : busy && event ? <><h1 className="answer">{hidden ? "Finding your wave" : eventName(event)}</h1><p className="clock" aria-hidden="true">{clock || step}</p></>
            : <h1>A wave has no return address.</h1>}
          {phase === "done" && result?.broken && <p>One clock, {placeName(result.broken)}, was set {BROKEN_MIN / 60} hours wrong.</p>}
        </div>
        <div ref={slot} className="slot" />
        <div className="act">
          {note && <p role="alert" className="note">{note}</p>}
          {(phase === "loading" || phase === "ready") && <button ref={main} className="main" disabled={phase === "loading"} onClick={() => event && find(event)}>Find where {event ? `the ${event.year} wave` : "it"} started</button>}
          {phase === "error" && <button ref={main} className="main" onClick={() => location.reload()}>Reload</button>}
          {phase === "pick" && <><button ref={main} className="main" onClick={anySpot}>Pick a spot for me</button>{event && <button onClick={() => find(event)}>Back to {event.year}</button>}</>}
          {phase === "done" && result && (result.hidden
            ? <><button ref={main} className="main" onClick={startHide}>Hide another</button>{result.broken ? <button onClick={() => hide(hidden!, false, true)}>Fix the clock</button> : <button onClick={() => hide(hidden!, true)}>Break one clock</button>}</>
            : <><button ref={main} className="main" onClick={startHide}>Hide one yourself</button><button onClick={() => find(event!)}>Run it again</button></>)}
        </div>
        <p className="warning">{WARNING}</p>
      </section>

      <section className="more">
        <h2>Try another real wave</h2>
        <p>Each one runs from its recorded arrival times. One of them fools me, and I left it in.</p>
        <ul className="waves">
          {events.map((e) => <li key={e.id}><button disabled={busy} onClick={() => { stage.current?.scrollIntoView({ behavior: "instant" }); find(e); }}>
            <strong>{eventName(e)}</strong><span>{e.gauges.length} gauges{e.magnitude ? `, magnitude ${e.magnitude}` : ""}</span></button></li>)}
        </ul>
        <h2>How it finds the start</h2>
        <p className="formula">speed = √(9.81 × depth)</p>
        <p>A tsunami is so long that only water depth sets its speed. From that I know how long the trip takes from any square of sea to each gauge.</p>
        <p>Then I try every square. Each gauge’s clock, minus its trip, says when the wave left. At the true start, all the gauges name the same moment. The pin goes where they disagree least.</p>
        <p>If too many squares fit almost as well, the answer is “Can’t tell”.</p>
        <h2>How close it gets</h2>
        <p>I fixed the rule first, then scored it once on {score.events} waves it had never seen.</p>
        <p className="formula">Middle miss: {km(score.medianKm)}</p>
        <p>Half the pins landed closer than that to the recorded source, and half landed farther away. Guessing the first gauge gives {km(score.firstGaugeKm)}, and pretending the sea is flat gives {km(score.flatKm)}. My pin beat the first gauge in {score.closerThanFirst} of {score.events}.</p>
        <p>That counts all {score.events}, even the {score.refused} where this app says “Can’t tell”. So {km(score.medianKm)} is not how close the pins you see here will be.</p>
        <p>With only {score.events} waves, the lead over the first gauge could still be luck. {score.over1000} pins were more than 1,000 km off.</p>
        <p>“Can’t tell” is too shy, and it does not catch every bad pin. It refused {score.refused} of the {score.events}, and those had a middle miss of {km(score.refusedMedianKm)}. The {score.answered} it answered had {km(score.answeredMedianKm)}. The Kuril Islands wave above is one of those.</p>
        <h2>What to know before you trust it</h2>
        <p>The recorded source is usually an earthquake’s centre. A big quake can break along hundreds of kilometres, so the wave may not start exactly there. That is why I say “distance from the recorded source”.</p>
        <p>The waves you can run here were picked because they work, apart from the one that fools me. They are examples, not the test score.</p>
        <p>When you hide a wave, I add an error to every clock. Half the errors are under {clockError || "…"} minutes, the usual gap I measured between real arrivals and my trip times. Your wave travels over the same map I search with, so it is easier than a real one.</p>
        <p className="sources">Arrival times: NCEI/WDS Global Historical Tsunami Database, NOAA, <a href="https://doi.org/10.7289/V5PN93H7">doi:10.7289/V5PN93H7</a>. Sea floor: ETOPO 2022, NOAA, <a href="https://doi.org/10.25921/fd45-gt74">doi:10.25921/fd45-gt74</a>.</p>
        <p className="last">{WARNING}</p>
      </section>
    </main>
  );
}
