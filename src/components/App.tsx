"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BROKEN_MIN } from "../engine/hide";
import { kmBetween, spotOf } from "../engine/grid";
import { openTrips } from "../engine/load";
import type { Ask, EventFile, Solved, Tell } from "../engine/messages";
import { COLS, ROWS, type Settings, type Spot } from "../engine/types";
import { CALM, type Bead, type Clay } from "./clay";
import { Nav } from "./frame";
import { middleOf } from "./globe";
import score from "../../public/data/score.json";
import { strengths } from "./glow";
import { eventName, gap, GROUPS, km, OPENER, placeName, whyText } from "./words";
import { dress, openView, type View } from "./view";
import { SixWaves, type SixWave } from "./SixWaves";

type Phase = "ready" | "working" | "out" | "back" | "done" | "error";
type Result = Solved & { source: Spot; hidden: boolean };
const LAND_NOTE = "That spot is land. Tap the sea.";
/** A tap I can not use moves to the nearest sea I can, and I say why. */
const MOVED = { land: "That was land, so I hid it in the nearest sea.", pole: "My map stops before the poles, so I hid it in the nearest sea I cover.", quiet: "No tide gauge can hear that water, so I hid it in the nearest sea one can." };
/** The view the still picture was taken from, so the live globe can take over without a jump. It stays there: only a hand turns this globe. */
export const OPENING: Spot = { lat: 10, lon: 168 };
/** At rest the globe holds the 2002 wave this many hours out, as in the picture. */ const REST_H = 5.5;
const OUT_S = 1.9, BACK_S = 1.6, LAND_S = .45, HOLD_S = 1, /** the magnifier opens */ OPEN_S = .45;
/** Past this many degrees from the middle a place sits too near the rim to read. */ const RIM = 52;
/** Seconds since the last frame. A long stall counts as a quarter second, so the wave does not skip, and a slow computer still keeps real time. */
const since = (was: number, now: number) => { const s = Math.max(0, now - was) / 1000; return s > .5 ? .25 : s; };
/**
 * How far out the front looks after each quarter of an hour: the root of the sea it has crossed, from the trip map itself.
 * The wave moves evenly in this, not in hours, or a wave in a shallow sea would sit there as a dot and then be gone.
 */
const reach = (trip: Float32Array) => {
  const area = new Float64Array(240); // 60 hours
  for (let r = 0; r < ROWS; r++) { const w = Math.cos((-74.75 + r / 2) * Math.PI / 180); for (let c = 0; c < COLS; c++) { const b = Math.floor(trip[r * COLS + c]! * 4) + 1; if (b < 240) area[b]! += w; } }
  let sum = 0; return area.map((x) => Math.sqrt((sum += x)));
};
const hoursAt = (far: Float64Array, d: number) => { let i = 1; while (i < 239 && far[i]! < d) i++; const a = far[i - 1]!, b = far[i]!; return (i - 1 + (b > a ? Math.min(1, (d - a) / (b - a)) : 1)) / 4; };
const farAt = (far: Float64Array, h: number) => { const i = Math.min(238, Math.floor(h * 4)); return far[i]! + (far[i + 1]! - far[i]!) * Math.min(1, h * 4 - i); };
/** About 27 degrees out. The wave always gets this far, or nine tenths of its sea, so there is a front to see. */ const CLEAR = 95;
/** About 60 degrees out, where the front nears the rim of the globe. Past it nobody can see the wave, so the rest goes by quickly. */ const EDGE = 200;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const near = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

export function App({ six, how, children }: { six: SixWave[]; how: React.ReactNode; children?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), poster = useRef<HTMLImageElement>(null), stage = useRef<HTMLElement>(null);
  const view = useRef<View | null>(null), worker = useRef<Worker | null>(null), main = useRef<HTMLButtonElement>(null), clock = useRef<HTMLParagraphElement>(null), glass = useRef<HTMLSpanElement>(null);
  /** Everything the globe shows lives here, and `paint` draws it. */
  const m = useRef({ lat: OPENING.lat, lon: OPENING.lon, zoom: 1, slide: 0, clay: { ...CALM } as Clay, grabbed: false, sharp: 2 });
  const box = useRef({ w: 0, h: 0, x: 0, y: 0, r: 0 });
  const seed = useRef(1), waiting = useRef<Ask["type"]>("open"), picks = useRef(0), keyed = useRef(false), pending = useRef<(() => void) | null>(null), run = useRef(0);
  /** What the globe has been told so far, so a second globe can take over in the middle of a run. */
  const told = useRef({ depth: null as Float32Array | null, trips: [] as Float32Array[], patch: null as Int32Array | null, strength: null as Float32Array | null });
  const trip = useCallback((i: number, t: Float32Array) => { told.current.trips[i] = t; view.current?.setTrip(i, t); }, []);
  const flight = useRef({ on: false, hours: 0, last: 0, t: 0, solved: null as Result | null, sent: 0, far: new Float64Array(240), out: 0, end: 0, was: 0 });
  const [phase, setPhase] = useState<Phase>("ready"), [plain, setPlain] = useState(false), [live, setLive] = useState(false);
  const [events, setEvents] = useState<EventFile[]>([]), [settings, setSettings] = useState<Settings | null>(null);
  const limits = useRef<Settings | null>(null);
  const [event, setEvent] = useState<EventFile | null>(null), [result, setResult] = useState<Result | null>(null), [hidden, setHidden] = useState<Spot | null>(null), [note, setNote] = useState(""), [before, setBefore] = useState<number | null>(null);
  const [aim, setAim] = useState(false), [ring, setRing] = useState(false); // waiting for you to tap the sea, and a ring that shows where
  const moved = useRef({ from: { lat: 0, lon: 0 } as Spot, deg: 40, why: "" }); // the tap that could not be used, and how far I have looked
  const now = useRef({ phase, events, live }); now.current = { phase, events, live };

  const ask = useCallback((a: Ask) => { if (a.type !== "prepare" && a.type !== "warm") waiting.current = a.type; worker.current?.postMessage(a); }, []);

  /**
   * Keeps the drawing smooth. `loop`: the last frame came from a running loop, so the time since then says how fast this machine is.
   * `busy`: how many parts of the wave are playing. `calm`: too slow for moving water, so it stands still. `best`: the most detail this chip can take.
   */
  const slow = useRef({ at: 0, n: 0, frames: 0, loop: false, busy: 0, idle: false, calm: false, best: 1 }), wake = useRef(() => {});
  const paint = useCallback((from?: "water" | "wave") => {
    const v = view.current, b = box.current, s = m.current, k = slow.current; if (!v || !b.r) return;
    if (from) {
      const t = performance.now(), gone = k.loop ? t - k.at : 0; k.at = t; k.loop = true;
      if (!k.calm && !still()) v.time += Math.min(gone, 100) / 1000;
      // If this machine cannot keep up, first the water gets simpler. Then a moving wave is drawn with fewer dots, and water at rest stands still.
      // The second step waits for less than 26 frames a second, so a screen that only shows 30 keeps its sharp picture. The first frames are always slow.
      if (gone && ++k.frames > 20) {
        if (gone <= (v.detail > .5 ? 24 : 38)) k.n = Math.max(0, k.n - 1);
        else if (++k.n > 12) { k.n = 0; if (v.detail > .5) v.detail = .5; else if (from === "wave") s.sharp = Math.max(1, s.sharp - .5); else { k.calm = true; k.idle = false; } }
      }
    }
    v.resize(b.w, b.h, b.x + s.slide * b.r, b.y, b.r * s.zoom, s.sharp); v.look({ lat: s.lat, lon: near(s.lon) }); v.draw(s.clay);
    const g = glass.current, l = v.lens; if (g) { g.style.visibility = l ? "visible" : "hidden"; if (l) { g.style.width = g.style.height = `${l.r * 2}px`; g.style.transform = `translate(${l.x - l.r}px, ${l.y - l.r}px)`; } }
  }, []);
  const soon = useRef(0);
  const later = useCallback(() => { if (slow.current.idle && !slow.current.busy) return; /* the water draws the next frame anyway */ cancelAnimationFrame(soon.current); soon.current = requestAnimationFrame(() => paint()); }, [paint]);
  const fit = useCallback(() => {
    const p = poster.current?.getBoundingClientRect(), s = stage.current?.getBoundingClientRect(); if (!p || !s || !p.width) return;
    box.current = { w: s.width, h: s.height, x: p.left - s.left + p.width / 2, y: p.top - s.top + p.height / 2, r: p.width / 2 / 1.1 }; // the picture has a tenth of air round the ball
    paint();
  }, [paint]);
  /** Brings places that are out of sight round to the front, at once. If they can already be seen, the globe stays where it is. */
  const face = useCallback((to: Spot, all: Spot[]) => {
    const c = m.current, here = { lat: c.lat, lon: near(c.lon) };
    if (all.some((p) => kmBetween(here, p) > RIM * 111.2)) Object.assign(c, { lat: Math.max(-55, Math.min(55, to.lat)), lon: to.lon });
  }, []);
  /** Runs one part of the wave for `s` seconds, drawing as it goes. A new run stops it. */
  const play = useCallback((s: number, part: (done: number) => void, then: () => void) => {
    const id = run.current, k = slow.current; let t = 0, was = performance.now(); if (!k.busy++) k.loop = k.idle;
    const next = (now: number) => {
      if (id !== run.current) return;
      t += since(was, now); was = now; part(Math.min(1, t / s)); paint("wave");
      if (t < s) requestAnimationFrame(next); else { k.busy--; then(); }
    };
    requestAnimationFrame(next);
  }, [paint]);
  const frame = useRef(0); // the next frame of the wave going out
  const calm = useCallback(() => {
    run.current++; cancelAnimationFrame(frame.current); Object.assign(flight.current, { on: false, sent: 0 }); Object.assign(slow.current, { busy: 0, n: 0, calm: false }); wake.current(); // a new wave: this machine gets a new chance
    m.current.clay = { ...CALM };
  }, []);
  const opening = useRef<Float32Array | null>(null);
  /** Back to the first picture: one real wave, standing still. */
  const rest = useCallback(() => {
    calm(); if (!opening.current) return;
    trip(0, opening.current); Object.assign(m.current.clay, { waves: [{ layer: 0, hours: REST_H }], out: 1, lift: 1 });
  }, [calm, trip]);

  const beads = (r: Solved, lit: number): Bead[] => r.gauges.map((g) => ({ lat: g.lat, lon: g.lon, lit, bad: g.place === r.broken }));
  const finish = useCallback((r: Result) => {
    const sure = r.found?.answered ?? false, c = m.current.clay, id = run.current;
    for (let i = flight.current.sent; i < Math.min(12, r.trips.length); i++) trip(i + 1, r.trips[i]!);
    flight.current.sent = 0; const f = r.found; told.current.patch = f?.patch ?? null;
    told.current.strength = f && limits.current ? strengths(f.patch, r.gauges.map((g, i) => ({ hours: g.hours, trip: r.trips[i]! })), f.cost, limits.current) : null; // only for the picture
    view.current?.setPatch(told.current.patch, told.current.strength);
    const last = Math.max(...r.gauges.map((g) => g.hours)), start = r.found?.startHours ?? last, at = { now: last };
    const rings = () => { if (clock.current) clock.current.textContent = `${gap(Math.max(0, last - at.now))} back`; c.waves = r.gauges.slice(0, 12).map((g, i) => ({ layer: i + 1, hours: g.hours - at.now })); };
    const lit = Array.from(r.found?.patch ?? []).filter((_, i, all) => i % Math.ceil(all.length / 600) === 0).map(spotOf);
    const spots = sure ? [r.found!.pin, r.source] : [r.source, ...(lit.length ? [middleOf(lit)] : [])], middle = middleOf(spots);
    const tiles = view.current?.sharpen(middle); void tiles?.then(later);
    const end = () => { setResult(r); setPhase("done"); };
    Object.assign(c, { out: 0, beads: beads(r, 1), pin: null, patch: 0, lens: 0 }); setPhase("back");
    if (!m.current.grabbed) face(middle, spots);
    // The rings are back where they started, so the pin is there too, and so is the answer.
    const meet = () => { at.now = start; rings(); Object.assign(c, { lift: sure ? (still() ? .55 : 1) : 0, patch: 1, pin: sure ? r.found!.pin : null, fall: sure && !still() ? .35 : 0, source: r.source }); end(); paint();
      if (sure && !still()) play(LAND_S, (d) => { c.fall = .35 * (1 - d) ** 3; c.lift = 1 - .45 * d; }, () => {}); };
    if (still()) { void Promise.race([tiles, new Promise((ok) => setTimeout(ok, 400))]).then(() => { if (id !== run.current) return; c.lens = 1; meet(); }); return; }
    let met = false; const once = () => { if (met || id !== run.current) return; met = true; meet(); setTimeout(async () => {
      await Promise.race([tiles, new Promise((ok) => setTimeout(ok, 400))]); if (id !== run.current) return; // the magnifier opens on a sharp picture, or after four tenths of a second without one
      m.current.sharp = 2; play(OPEN_S, (d) => { c.lens = 1 - (1 - d) ** 3; }, () => {}); }, HOLD_S * 1000); };
    rings(); c.lift = 1;
    play(BACK_S, (d) => { if (met) return; at.now = last + (start - last) * d * d * (3 - 2 * d); rings(); }, once);
    setTimeout(once, (BACK_S + 1.5) * 1000); // a computer too slow to draw this still gets its answer on time
  }, [paint, face, play, trip, later]);
  /** The answer. Any wave still going out stops first. */
  const done = useRef(finish); done.current = (r) => { if (flight.current.on) { flight.current.on = false; cancelAnimationFrame(frame.current); slow.current.busy = 0; } finish(r); };

  /** The wave going out. It runs on its own until the search is ready, then lands on the last gauge on time. */
  const step = useRef((now: number) => {
    const f = flight.current, c = m.current.clay; if (!f.on) return;
    const dt = since(f.was, now); f.was = now; f.t += dt;
    if (f.solved) { f.end ||= Math.max(f.out, farAt(f.far, f.last), Math.min(CLEAR, f.far[239]! * .95)); const near = f.out < EDGE && f.end > EDGE; f.out += ((near ? EDGE : f.end) - f.out) * Math.min(1, (near ? 1 : 1.7) * dt / Math.max(dt, (near ? OUT_S * .85 : OUT_S) - f.t)); /* it slows down as it comes in */ } else f.out += dt * Math.max(14, 68 - f.t * 18);
    f.hours = hoursAt(f.far, f.out);
    c.waves = [{ layer: 0, hours: f.hours }];
    if (f.solved && f.sent < Math.min(12, f.solved.trips.length)) trip(f.sent + 1, f.solved.trips[f.sent++]!); // one a frame, so nothing stutters
    if (f.solved) c.beads = f.solved.gauges.map((g) => ({ lat: g.lat, lon: g.lon, bad: g.place === f.solved!.broken, lit: Math.max(0, Math.min(1, (f.hours - g.hours + .25) / Math.max(.5, f.last / 9))) }));
    if (clock.current) clock.current.textContent = `${gap(f.hours)} out`;
    paint("wave");
    if (f.solved && f.out >= f.end - .02) { f.on = false; slow.current.busy--; done.current(f.solved); } else frame.current = requestAnimationFrame(step.current);
  });

  // The water moves only while somebody can see it: on screen, in the open tab, and not for people who asked for less motion.
  useEffect(() => {
    if (!live || plain) return;
    const k = slow.current, less = matchMedia("(prefers-reduced-motion: reduce)"); let id = 0, seen = false;
    const may = () => seen && !document.hidden && !less.matches && !k.calm && !!view.current?.detail;
    const tick = () => { id = 0; if (!(k.idle = may())) return; id = requestAnimationFrame(tick); if (!k.busy) paint("water"); };
    const go = () => { if (id || !may()) return; if (!k.busy) k.loop = false; k.idle = true; id = requestAnimationFrame(tick); };
    const back = () => { k.loop = false; if (document.hidden) return; Object.assign(k, { n: 0, frames: 0, calm: false }); if (view.current) view.current.detail = k.best; go(); }; // the tab is open again: start fresh
    const watch = new IntersectionObserver((all) => { seen = all[all.length - 1]!.isIntersecting; go(); });
    wake.current = go; watch.observe(canvas.current!); document.addEventListener("visibilitychange", back); less.addEventListener("change", go);
    return () => { wake.current = () => {}; k.idle = false; cancelAnimationFrame(id); watch.disconnect(); document.removeEventListener("visibilitychange", back); less.removeEventListener("change", go); };
  }, [live, plain, paint]);

  const latest = useRef<{ find: (e: EventFile) => void; any: () => void; nudge: () => boolean }>({ find: () => {}, any: () => {}, nudge: () => false });
  useEffect(() => {
    let gone = false;
    let v: View; try { v = view.current = openView(canvas.current!, plain); } catch { setPlain(true); return; }
    if (plain && !told.current.depth) setLive(false); // nothing to draw yet, so the picture stays up
    (window as unknown as { orphan?: unknown }).orphan = m.current;
    const { depth, trips, patch, strength } = told.current; if (depth) v.setDepth(depth);
    trips.forEach((t, i) => v.setTrip(i, t)); if (patch) v.setPatch(patch, strength);
    const el = canvas.current!, lost = () => { if (!gone && v.clay) setPlain(true); }; el.addEventListener("webglcontextlost", lost); // the graphics chip gave up: draw it flat
    fit();
    const wave = opening.current ? null : fetch("/look/opening-trip.bin.gz").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(openTrips).then((t) => { opening.current = t; }, () => {}); // without it the globe is just calm
    void Promise.all([dress(v, Math.min(innerWidth, innerHeight) > 599 && innerWidth * devicePixelRatio > 1100), wave]).then(async () => {
      if (gone) return;
      if (now.current.phase === "ready") rest();
      await v.first(); if (gone) return; // the still picture stays up until the globe has its wave too
      slow.current.best = v.detail; paint(); if (v.clay || told.current.depth) setLive(true);
    }, () => { if (!gone && v.clay) setPlain(true); });
    const watch = new ResizeObserver(fit); watch.observe(stage.current!); watch.observe(poster.current!);
    return () => { gone = true; watch.disconnect(); el.removeEventListener("webglcontextlost", lost); v.close(); view.current = null; };
  }, [plain, fit, paint, rest]);

  useEffect(() => {
    let w: Worker;
    try { w = new Worker(new URL("../engine/worker.ts", import.meta.url), { type: "module" }); } catch { setPhase("error"); return; }
    worker.current = w; const id = () => run.current;
    w.onerror = () => setPhase("error");
    w.onmessage = ({ data: t }: MessageEvent<Tell>) => {
      const c = m.current.clay;
      if (t.type === "opened") {
        const asked = Number(new URLSearchParams(location.search).get("wave")), named = t.events.find((x) => x.id === asked), first = t.events.find((x) => x.id === OPENER)!;
        view.current?.setDepth((told.current.depth = t.depth)); setEvents(t.events); setSettings((limits.current = t.settings)); now.current.events = t.events;
        if (!view.current?.clay) { setLive(true); paint(); }
        const before = run.current; pending.current?.(); // a tap made while loading beats the wave in the address, unless it was on land
        if (run.current === before) { if (named) latest.current.find(named); else ask({ type: "prepare", id: first.id }); }
        pending.current = null; setTimeout(() => ask({ type: "warm" }), 150);
      } else if (t.type === "hide-out") {
        c.source = t.source;
        if (still() || !flight.current.on) return;
        trip(0, t.trip); Object.assign(flight.current, { t: 0, hours: 0, out: 0, end: 0, far: reach(t.trip) }); Object.assign(c, { out: 1, lift: 1 });
        setPhase("out"); flight.current.was = performance.now(); slow.current.busy = 1; slow.current.loop = slow.current.idle; cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(step.current);
      } else if (t.type === "hide-solved") {
        const r = { ...t, hidden: true };
        if (flight.current.on && !still()) Object.assign(flight.current, { solved: r, last: Math.max(...t.gauges.map((g) => g.hours)) }); else done.current(r);
      } else if (t.type === "event-solved") {
        const e = now.current.events.find((x) => x.id === t.id)!, r = { ...t, source: e.source, hidden: false };
        if (flight.current.on && !still()) Object.assign(flight.current, { solved: r, last: Math.max(...t.gauges.map((g) => g.hours)) }); else done.current(r);
      } else if (t.type === "not-sea") {
        if (picks.current > 0 && picks.current < 20) return latest.current.any();
        if (latest.current.nudge()) return;
        rest(); setNote(t.cutOff ? "No gauge can hear that water. Tap the open sea." : LAND_NOTE); setPhase("ready"); paint();
      } else if (t.type === "failed" && t.during !== "prepare" && t.during !== "warm") {
        if (t.during === "open") return setPhase("error");
        rest(); setNote(t.during === "hide" ? "That one went wrong on my side. Try another spot." : "The gauge maps did not load. Check your connection and try again."); setPhase("ready"); paint();
      }
      void id;
    };
    w.postMessage({ type: "open", base: new URL("data/", document.baseURI).href } satisfies Ask);
    const f = flight.current;
    return () => { w.terminate(); f.on = false; };
  }, [ask, rest, paint, trip]);

  useEffect(() => {
    const key = () => { keyed.current = true; }, touch = () => { keyed.current = false; };
    addEventListener("keydown", key); addEventListener("pointerdown", touch); return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", touch); };
  }, []);
  // The pressed button goes away, so hand keyboard focus to the next one.
  useEffect(() => {
    if (keyed.current && (phase === "done" || phase === "ready") && document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [phase, aim]);
  const found = result?.found ?? null, sure = found?.answered ?? false, miss = result && found ? kmBetween(found.pin, result.source) : null;
  const begin = () => { calm(); setNote(""); setResult(null); setPhase("working"); m.current.grabbed = false; if (box.current.w > 899) m.current.sharp = Math.min(1.5, m.current.sharp); }; // fewer dots while it moves, all of them once it rests
  /** Before the map is in, a tap waits for it. */
  const whenOpen = (f: () => void) => { if (now.current.events.length) f(); else { pending.current = f; setPhase("working"); } };
  function find(e: EventFile) {
    begin(); setHidden(null); setEvent(e);
    history.replaceState(null, "", e.id === OPENER ? location.pathname : `?wave=${e.id}`);
    m.current.clay.beads = e.gauges.map((g) => ({ lat: g.lat, lon: g.lon, lit: 0 }));
    Object.assign(flight.current, { on: true, t: 0, hours: 0, last: 0, solved: null, sent: 0 });
    void view.current?.sharpen(e.source); face(e.source, [e.source]); paint(); ask({ type: "event", id: e.id });
  }
  function hide(spot: Spot, broken = false, keep = broken, why = "") { // keep: the same small clock mistakes as last time
    const v = view.current; if (!v) return;
    if (!v.isSea(spot)) {
      moved.current = { from: spot, deg: 0, why: v.onMap(spot) ? MOVED.land : MOVED.pole };
      if (!nudge()) { setNote(LAND_NOTE); setPhase((p) => (p === "working" ? "ready" : p)); }
      return;
    }
    if (!why) moved.current = { from: spot, deg: 0, why: MOVED.quiet };
    if (!keep) seed.current = Math.floor(Math.random() * 1e6) + 1;
    if (broken) setBefore(sure ? miss : null);
    begin(); setNote(why); setHidden(spot); history.replaceState(null, "", location.pathname);
    m.current.clay.source = spot; Object.assign(flight.current, { on: !broken, t: 0, hours: 0, last: 0, solved: null, sent: 0 });
    void v.sharpen(spot); /* so the magnifier's map is here before the answer */ paint(); ask({ type: "hide", spot, seed: seed.current, broken });
  }
  /** The nearest open water to the tap, further out each time I am asked again. False when there is none in reach. */
  function nudge() {
    const v = view.current, { from, why } = moved.current, rad = Math.PI / 180; if (!v) return false;
    for (let d = moved.current.deg + .5; d < 40; d += .5) for (let b = 0; b < 360; b += 10) {
      const a = from.lat * rad, c = d * rad, lat = Math.asin(Math.sin(a) * Math.cos(c) + Math.cos(a) * Math.sin(c) * Math.cos(b * rad));
      const p = { lat: lat / rad, lon: near(from.lon + Math.atan2(Math.sin(b * rad) * Math.sin(c) * Math.cos(a), Math.cos(c) - Math.sin(a) * Math.sin(lat)) / rad) };
      if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([y, x]) => v.isSea({ lat: p.lat + y!, lon: near(p.lon + x!) }))) continue; // open water, not a lake or a creek
      moved.current.deg = d; hide(p, false, false, why); return true;
    }
    return false;
  }
  function any() {
    for (let i = 0; i < 200; i++) { // Somewhere on the side you are looking at.
      const p = { lat: Math.max(-60, Math.min(60, m.current.lat + Math.random() * 80 - 40)), lon: near(m.current.lon + Math.random() * 100 - 50) }; if (kmBetween({ lat: m.current.lat, lon: near(m.current.lon) }, p) < (RIM - 6) * 111.2 && view.current?.isSea(p)) { picks.current++; return hide(p); } }
  }
  latest.current = { find, any, nudge };
  const pick = () => { setAim(true); setNote(""); setRing(!!view.current?.isSea({ lat: m.current.lat, lon: near(m.current.lon) })); };
  const again = () => { pick(); rest(); setNote(""); setResult(null); setHidden(null); setPhase("ready"); history.replaceState(null, "", location.pathname); paint(); };

  // Drag turns the globe. A tap that did not move hides a wave.
  const hold = useRef<{ x: number; y: number; lat: number; lon: number; moved: boolean; id: number } | null>(null);
  const spotAt = (e: React.PointerEvent) => { const b = canvas.current!.getBoundingClientRect(); return view.current?.place(e.clientX - b.left, e.clientY - b.top) ?? null; };
  const down = (e: React.PointerEvent) => { if (e.isPrimary && !e.button) hold.current = { x: e.clientX, y: e.clientY, lat: m.current.lat, lon: m.current.lon, moved: false, id: e.pointerId }; };
  const move = (e: React.PointerEvent) => {
    const h = hold.current, v = view.current, s = m.current; if (!v) return;
    if (!h || !e.buttons) {
      if (e.pointerType === "mouse") { const p = spotAt(e); canvas.current!.style.cursor = p && v.isSea(p) ? "pointer" : ""; }
      return;
    }
    const dx = e.clientX - h.x, dy = e.clientY - h.y; if (!h.moved && Math.hypot(dx, dy) < 8) return;
    if (!h.moved) { h.moved = s.grabbed = true; setRing(false); canvas.current!.style.cursor = "grabbing"; (e.currentTarget as Element).setPointerCapture(e.pointerId); }
    const k = 60 / v.radius; s.lat = Math.max(-70, Math.min(70, h.lat + dy * k)); s.lon = h.lon - dx * k; later();
  };
  const up = (e: React.PointerEvent) => {
    const h = hold.current; hold.current = null; canvas.current!.style.cursor = ""; if (!h || h.moved) return;
    if (now.current.phase !== "ready" && now.current.phase !== "done") return;
    const p = spotAt(e); if (p) { picks.current = 0; whenOpen(() => hide(p)); }
  };
  const drop = () => { hold.current = null; };

  const busy = phase === "working" || phase === "out" || phase === "back", spotWord = result?.hidden ? "from where you hid it" : "from the recorded source";
  const said = sure ? `The pin is ${km(miss!)} ${spotWord}.` : `The app can’t tell where this wave began.${result && settings ? ` ${whyText(found, settings)}` : ""}`;
  const lucky = result?.hidden && miss !== null && miss < 1 ? " My pin hit your exact map square. That was luck." : "";
  const brokenLine = result?.broken ? <>One clock, {placeName(result.broken)}, was set {BROKEN_MIN / 60} hours wrong. {sure && "I go by the middle clock, so one bad one has less pull. "}{before === null ? `With the right time I could not tell${sure ? "" : " either"}.` : <>With the right time I was <b>{km(before)}</b> off.</>}</> : null;
  const real = () => whenOpen(() => find(now.current.events.find((e) => e.id === OPENER)!));

  return (
    <main>
      <section ref={stage} className="stage" data-phase={phase} data-live={live} data-answered={phase === "done" ? String(sure) : undefined}>
        <div className="slot" aria-hidden="true">
          <img ref={poster} src="/look/opening.webp" alt="" fetchPriority="high" onLoad={fit} />
        </div>
        <canvas key={plain ? "plain" : "clay"} ref={canvas} role="img" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={drop}
          aria-label={result && phase === "done" ? `Globe. ${said}` : "Globe of the sea floor. Tap the sea to hide a wave."} />
        <span ref={glass} className="lens" aria-hidden="true" />
        <div className="slot over">
          {phase === "ready" && aim && ring && <span className="ring" aria-hidden="true" />}
          {note && <p role="alert" className="note">{note}</p>}
        </div>
        <Nav />
        <p className="hush" role="status">{phase === "done" && result ? said : busy ? "Working it out." : phase === "error" ? "The map did not load. Check your connection, then reload the page." : ""}</p>
        <div className="say">
          {phase === "done" && result ? (sure ? <div key="found">
              <h1 className="answer"><span className={miss! >= 1000 ? "figure long" : "figure"}>{km(miss!)}</span> {spotWord}</h1>
              <p>{result.broken ? brokenLine : result.hidden ? <>On {score.events} real waves my middle miss was <b>{km(score.medianKm)}</b>: half were closer, half further. Here I had {result.gauges.length} gauge clocks, each a little wrong on purpose.</>
                : event!.id === OPENER ? <>I picked {eventName(event!)} because it went well. My middle miss on {score.events} real waves is <b>{km(score.medianKm)}</b>, and <span className="nb">{km(score.answeredMedianKm)}</span> on the {score.answered} I answered.</>
                : <>{eventName(event!)}. {miss! > 1000 ? "This one fooled me." : `Found from ${result.gauges.length} arrival times.`} {GROUPS[event!.group].line}</>}{lucky}</p>
            </div> : <div key="unsure">
              <h1 className="answer"><span className="figure words">Can’t tell</span></h1>
              {result.broken && <p>{brokenLine}</p>}<p>{!result.hidden && `${eventName(event!)}. `}{whyText(found, settings!)}{miss !== null && <> My best single spot was <b>{km(miss)}</b> {spotWord}.</>}{!result.hidden && ` ${GROUPS[event!.group].line}`}</p>
            </div>)
            : phase === "error" ? <><h1>The map did not load.</h1><p>Check your connection, then reload the page.</p></>
            : busy ? <div key="busy"><h1 className="busy">{phase === "back" ? <>Now I run it<br /><i>backwards.</i></> : <>There it goes.<br /><i>I only see the clocks.</i></>}</h1><p ref={clock} className="clock" aria-hidden="true">{phase === "working" ? "\u00a0" : null}</p></div>
            : aim ? <div key="aim"><h1>Tap any sea.<br /><i>I’ll find<br />your spot.</i></h1><p>Your tap starts a wave there. I only get to see when it reaches the tide gauges. Drag to turn the globe.</p></div>
            : <div key="ask"><h1>Hide a tsunami.<br /><i>I’ll find where<br />it began.</i></h1><p>This looks back at old waves. It is not a live warning. I work backwards from the times a wave reached the tide gauges.</p></div>}
        </div>
        <div className="act">
          {phase === "done" && result && <p className="key">{sure && <span className="k-pin">My pin</span>}<span className="k-source">{result.hidden ? "You hid it" : "Recorded source"}</span><span className="k-patch">Fits the clocks</span>{result.broken && <span className="k-bad">{BROKEN_MIN / 60} h wrong</span>}<span className="k-gauge">Gauge</span></p>}
          {phase === "ready" && (aim
            ? <><button key="pick" ref={main} className="main" onClick={() => { picks.current = 0; whenOpen(any); }}>Pick a spot for me</button><button key="real" onClick={real}>Watch a real one</button></>
            : <><button key="try" ref={main} className="main" onClick={pick}>Try it yourself</button><button key="real" onClick={real}>Watch a real one</button></>)}
          {phase === "ready" && <p className="or">The real one is the Bismarck Sea, 2002. On {score.events} real waves my middle miss was {km(score.medianKm)}.</p>}
          {phase === "error" && <button ref={main} className="main" onClick={() => location.reload()}>Reload</button>}
          {phase === "done" && result && (result.hidden
            ? <><button ref={main} className="main" onClick={again}>Hide another</button><button onClick={() => hide(hidden!, !result.broken, true)}>{result.broken ? "Fix the clock" : "Break one clock"}</button></>
            : <><button ref={main} className="main" onClick={again}>Hide one yourself</button><button onClick={() => find(event!)}>Run it again</button></>)}
        </div>
      </section>
      {how}
      <SixWaves six={six} busy={busy} find={(id) => { stage.current?.scrollIntoView({ behavior: "instant" }); whenOpen(() => find(now.current.events.find((e) => e.id === id)!)); }} />
      {children}
    </main>
  );
}
