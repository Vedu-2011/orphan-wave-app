"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BROKEN_MIN } from "../engine/hide";
import { kmBetween } from "../engine/grid";
import type { Ask, EventFile, Solved, Tell } from "../engine/messages";
import type { Settings, Spot } from "../engine/types";
import { EMPTY, Globe, middleOf, type Mark, type Scene } from "./globe";
import { Nav, Warning, WARNING } from "./frame";
import score from "../../public/data/score.json";
import { eventName, gap, GROUPS, km, OPENER, placeName, SECOND, whyText } from "./words";

type Phase = "loading" | "ready" | "working" | "rings" | "done" | "pick" | "error";
type Result = Solved & { source: Spot; hidden: boolean };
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

/** The opener first, Alaska second, then the rest as they come. */
const listed = (e: EventFile) => (e.id === OPENER ? 0 : e.id === SECOND ? 1 : 2);
const rivals = (e: EventFile) => `Guessing the first gauge is ${km(e.result.firstGaugeKm)} off, and a flat ocean is ${km(e.result.flatKm)} off.`;

export function App({ children }: { children?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), slot = useRef<HTMLDivElement>(null), stage = useRef<HTMLElement>(null);
  const globe = useRef<Globe | null>(null), scene = useRef<Scene>(EMPTY), facing = useRef<Spot>({ lat: 20, lon: -150 }), worker = useRef<Worker | null>(null);
  const turned = useRef(false), acted = useRef(false), main = useRef<HTMLButtonElement>(null);
  const frame = useRef(0), seed = useRef(1), waiting = useRef<Ask["type"]>("open"), picks = useRef(0);
  const [phase, setPhase] = useState<Phase>("loading");
  const [events, setEvents] = useState<EventFile[]>([]), [settings, setSettings] = useState<Settings | null>(null);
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
        draw();
  }, [draw]);

  /** Rings run back from every gauge on one shared clock, meet, then the pin drops. */
  const play = useCallback((r: Result) => {
    cancelAnimationFrame(frame.current);
    setResult(r);
    const last = Math.max(...r.gauges.map((g) => g.hours)), start = r.found?.startHours ?? 0, sure = r.found?.answered ?? false;
    const base: Partial<Scene> = { labels: true, gauges: marks(r.gauges, r.broken), patch: null, pin: null, drop: 0, source: r.hidden ? r.source : null };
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

  const linked = useRef<EventFile | null>(null), latest = useRef({ events, play }); latest.current = { events, play };
  useEffect(() => {
    let w: Worker;
    try { w = new Worker(new URL("../engine/worker.ts", import.meta.url), { type: "module" }); } catch { setPhase("error"); return; }
    worker.current = w;
    w.onerror = () => { setPhase("error"); };
    w.onmessage = ({ data: m }: MessageEvent<Tell>) => {
      if (m.type === "opened") {
        // A link from the wave list names its wave: /?wave=1902
        const asked = Number(new URLSearchParams(location.search).get("wave")), named = m.events.find((x) => x.id === asked), first = named ?? m.events.find((x) => x.id === OPENER) ?? m.events[0]!;
        linked.current = named ?? null;
        setEvents(m.events); setSettings(m.settings); setEvent(first);
        globe.current = new Globe(canvas.current!, m.depth);
        scene.current = { ...EMPTY, gauges: fromFile(first) };
        face(middleOf(first.gauges)); fit();
        setPhase("ready");
        w.postMessage({ type: "prepare", id: first.id } satisfies Ask);
      } else if (m.type === "event-solved") {
        const e = latest.current.events.find((x) => x.id === m.id)!;
        latest.current.play({ ...m, source: e.source, hidden: false });
      } else if (m.type === "hide-step") setStep(`Tracing back from gauge ${m.done} of ${m.of}`);
      else if (m.type === "hide-solved") latest.current.play({ ...m, hidden: true });
      else if (m.type === "not-sea") {
        // The app picked a closed sea by itself, so it picks again.
        if (picks.current > 0 && picks.current < 20) return anyNow.current();
        setNote(m.cutOff ? "No gauge can hear that water. Tap the open sea." : LAND_NOTE); draw({ source: null }); setPhase("pick"); }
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

  // A link to one wave runs it straight away.
  useEffect(() => { const e = linked.current; if (phase === "ready" && e) { linked.current = null; findNow.current(e); } }, [phase]);

  function find(e: EventFile) {
    cancelAnimationFrame(frame.current);
    setNote(""); setResult(null); setHidden(null); setStep("Fetching the gauge maps"); setPhase("working");
    if (e.id !== event?.id || hidden) face(middleOf(e.gauges));
    setEvent(e);
    history.replaceState(null, "", e.id === OPENER ? location.pathname : `?wave=${e.id}`);
    draw({ ...EMPTY, labels: true, gauges: fromFile(e) });
    ask({ type: "event", id: e.id });
  }
  const findNow = useRef(find); findNow.current = find;
  function startHide() {
    cancelAnimationFrame(frame.current);
    setNote(""); setResult(null); setPhase("pick");
    draw({ ...EMPTY, labels: true });
    history.replaceState(null, "", location.pathname);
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
      if (globe.current?.isSea(p)) { picks.current++; face(p); return hide(p); }
    }
  }
  const anyNow = useRef(anySpot); anyNow.current = anySpot;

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
    if (p) { picks.current = 0; hide(p); }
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
        <Nav />
        <div className="say" aria-live="polite">
          {phase === "done" && result ? (
            sure ? <>
              <h1 className="answer"><span className="figure">{km(miss!)}</span> from {spotWord}</h1>
              <p>{result.hidden ? `Found from ${result.gauges.length} clocks alone, each a little wrong.`
                : `${miss! > 1000 ? `This one fooled me. ${result.gauges.length} clocks pointed to the wrong place.` : `Found from ${result.gauges.length} arrival times alone.`} ${rivals(event!)}`}</p>
            </> : <>
              <h1 className="answer"><span className="figure">Can’t tell</span></h1>
              <p>{whyText(found, settings!)}{miss !== null && ` My best single spot was ${km(miss)} from ${spotWord}.`}{!result.hidden && ` ${rivals(event!)}`}</p>
            </>
          ) : phase === "pick" ? <h1>Tap any sea to hide a wave.</h1>
            : phase === "error" ? <><h1>The map did not load.</h1><p>Check your connection, then reload the page.</p></>
            : busy && event ? <><h1 className="answer">{hidden ? "Finding your wave" : eventName(event)}</h1><p className="clock" aria-hidden="true">{clock || step}</p></>
            : <h1>A wave has no return address.</h1>}
          {phase === "done" && result?.broken && <p>One clock, {placeName(result.broken)}, was set {BROKEN_MIN / 60} hours wrong.</p>}
          {phase === "done" && result && !result.hidden && (event!.id === OPENER
            ? <><p className="beside">The middle miss of all {score.events} test waves is <b className="middle">{km(score.medianKm)}</b>.</p><p className="role">I picked this one. The app had never been tuned on it, and it did better here than on most. Of the {score.answered} test waves it answered, this is the closest. Their middle miss is {km(score.answeredMedianKm)}.</p></>
            : <p className="role">{GROUPS[event!.group].line}</p>)}
        </div>
        <div ref={slot} className="slot" />
        <div className="act">
          {note && <p role="alert" className="note">{note}</p>}
          {(phase === "loading" || phase === "ready") && <button ref={main} className="main" disabled={phase === "loading"} onClick={() => event && find(event)}>Find where {event ? `the ${event.year} wave` : "it"} started</button>}
          {(phase === "loading" || phase === "ready") && <a className="own-link" href="/own">Use your own gauge times</a>}
          {phase === "error" && <button ref={main} className="main" onClick={() => location.reload()}>Reload</button>}
          {phase === "pick" && <><button ref={main} className="main" onClick={() => { picks.current = 0; anySpot(); }}>Pick a spot for me</button>{event && <button onClick={() => find(event)}>Back to {event.year}</button>}</>}
          {phase === "done" && result && (result.hidden
            ? <><button ref={main} className="main" onClick={startHide}>Hide another</button>{result.broken ? <button onClick={() => hide(hidden!, false, true)}>Fix the clock</button> : <button onClick={() => hide(hidden!, true)}>Break one clock</button>}</>
            : <><button ref={main} className="main" onClick={startHide}>Hide one yourself</button><button onClick={() => find(event!)}>Run it again</button></>)}
        </div>
        <p className="warning">{WARNING}</p>
      </section>

      <section className="more">
        <h2>Try another real wave</h2>
        <p>I picked these six, mostly because the app does well on them, so they are not a fair sample. The distance is how far off the pin was. <a href="/waves">See all {events.length || 163} waves and every miss</a>.</p>
        <ul className="waves">
          {events.filter((e) => e.picked).sort((a, b) => listed(a) - listed(b)).map((e) => <li key={e.id}><button disabled={busy} onClick={() => { stage.current?.scrollIntoView({ behavior: "instant" }); find(e); }}>
            <strong>{eventName(e)}</strong><span>{e.gauges.length} gauges{e.magnitude ? `, magnitude ${e.magnitude}` : ""}</span><span>{km(e.result.missKm)} off</span></button></li>)}
        </ul>
        {children}
        <Warning />
      </section>
    </main>
  );
}
