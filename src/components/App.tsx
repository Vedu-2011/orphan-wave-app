"use client";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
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
import { glideOn, pressed, pressOn, pushed, released, rests, turned, type Glide, type Press, type Trail } from "./touch";
import { buzz, Notes, reached } from "./sound";
import { bag, clues, FRESH, openAsks, ROUNDS, verdict, VERDICTS } from "./game";
import { follow, MOST, moved, Newest, type MoveAsk, type Moved } from "./retime";
import { dress, openView, type View } from "./view";
import { SixWaves, type SixWave } from "./SixWaves";

type Phase = "ready" | "guess" | "working" | "out" | "back" | "done" | "error";
type Result = Solved & { source: Spot; hidden: boolean };
const PULL = "Pull the wave";
/** How near a gauge a tap has to be to mean the gauge, in points. While a clock is being moved a near miss still means a gauge, not a new wave. */ const TOUCH = 22, TOUCH_MOVING = 40;
const LAND_NOTE = "That spot is land. Tap the sea.";
/** A tap I can not use moves to the nearest sea I can, and I say why. */
const MOVED = { land: "That was land, so I hid it in the nearest sea.", pole: "My map stops before the poles, so I hid it in the nearest sea I cover.", quiet: "No tide gauge can hear that water, so I hid it in the nearest sea one can." };
/** The view the still picture was taken from, so the live globe can take over without a jump. It stays there: only a hand turns this globe. */
export const OPENING: Spot = { lat: 10, lon: 168 };
/** At rest the globe holds the 2002 wave this many hours out, as in the picture. */ const REST_H = 5.5;
/** how long the gauges of a hidden wave take to light */ const LIGHTS_S = 6;
const OUT_S = 1.9, BACK_S = 1.6, LAND_S = .45, HOLD_S = 1, /** the magnifier opens */ OPEN_S = .45;
/** Past this many degrees from the middle a place sits too near the rim to read. */ const RIM = 52;
const unseen = (at: Spot, all: Spot[]) => all.some((p) => kmBetween({ lat: at.lat, lon: near(at.lon) }, p) > RIM * 111.2);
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
const endOf = (far: Float64Array, last: number) => Math.max(farAt(far, last + .05), Math.min(CLEAR, far[239]! * .95));
/** About 60 degrees out, where the front nears the rim of the globe. Past it nobody can see the wave, so the rest goes by quickly. */ const EDGE = 200;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** "1 h 5 min late", "20 min early" or "On time". */ const late = (by: number) => (by ? `${gap(Math.abs(by) / 60)} ${by > 0 ? "late" : "early"}` : "On time");
const near = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

export function App({ six, how, children }: { six: SixWave[]; how: React.ReactNode; children?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null), poster = useRef<HTMLImageElement>(null), stage = useRef<HTMLElement>(null);
  const view = useRef<View | null>(null), worker = useRef<Worker | null>(null), main = useRef<HTMLButtonElement>(null), clock = useRef<HTMLParagraphElement>(null), glass = useRef<HTMLSpanElement>(null);
  /** Everything the globe shows lives here, and `paint` draws it. */
  const m = useRef({ lat: OPENING.lat, lon: OPENING.lon, zoom: 1, slide: 0, clay: { ...CALM } as Clay, /** a hand is turning it right now */ grabbed: false, sharp: 2, /** a finger on the water */ press: null as Press | null, /** still turning after a hand let go */ glide: null as Glide | null, /** gauges flashing because the wave just got there, 1 fading to 0 */ hits: [] as number[], /** where the pin is on its way to while a clock is pulled */ to: null as Spot | null });
  const box = useRef({ w: 0, h: 0, x: 0, y: 0, r: 0 });
  const seed = useRef(1), waiting = useRef<Ask["type"]>("open"), picks = useRef(0), keyed = useRef(false), pending = useRef<(() => void) | null>(null), run = useRef(0);
  /** What the globe has been told so far, so a second globe can take over in the middle of a run. */
  const told = useRef({ depth: null as Float32Array | null, trips: [] as Float32Array[], patch: null as Int32Array | null, strength: null as Float32Array | null });
  const trip = useCallback((i: number, t: Float32Array) => { told.current.trips[i] = t; view.current?.setTrip(i, t); }, []);
  const flight = useRef({ on: false, hours: 0, last: 0, t: 0, solved: null as Result | null, sent: 0, far: new Float64Array(240), out: 0, end: 0, was: 0 });
  const [phase, setPhase] = useState<Phase>("ready"), [plain, setPlain] = useState(false), [live, setLive] = useState(false);
  const [events, setEvents] = useState<EventFile[]>([]), [settings, setSettings] = useState<Settings | null>(null);
  const limits = useRef<Settings | null>(null), /** what the engine was last asked about. An answer to anything older is dropped. */ want = useRef<{ id?: number; at: Spot } | null>(null);
  /** Beat the app. The engine may be ready long before the guess, so its answer waits here and nothing of it is shown. */
  const [game, setGame] = useState<{ guess: Spot | null; /** where the pin stands before it counts */ mark: Spot | null } | null>(null), [tally, setTally] = useState({ you: 0, app: 0 }), round = useRef<{ gauges: Solved["gauges"]; end: number; mark: Spot | null; guess: Spot | null; solved: Result | null; /** the maps did not come: ask again when the guess is in */ failed: boolean } | null>(null), order = useRef<number[]>([]), clue = useRef<HTMLParagraphElement>(null);
  const [event, setEvent] = useState<EventFile | null>(null), [result, setResult] = useState<Result | null>(null), [hidden, setHidden] = useState<Spot | null>(null), [note, setNote] = useState(""), [before, setBefore] = useState<number | null>(null);
  const [aim, setAim] = useState(false), [ring, setRing] = useState(false); // waiting for you to tap the sea, and a ring that shows where
  const stray = useRef({ from: { lat: 0, lon: 0 } as Spot, deg: 40, why: "" }); // the tap that could not be used, and how far I have looked
  const now = useRef({ phase, events, live }); now.current = { phase, events, live };

  const asked = useRef(openAsks());
  const ask = useCallback((a: Ask) => { if (a.type === "event") asked.current.ask(a.id); if (a.type !== "prepare" && a.type !== "warm") waiting.current = a.type; worker.current?.postMessage(a); }, []);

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
    v.resize(b.w, b.h, b.x + s.slide * b.r, b.y, b.r * s.zoom, s.sharp); v.look({ lat: s.lat, lon: near(s.lon) }); v.press = s.press; v.hits = s.hits; v.draw(s.clay);
    const g = glass.current, l = v.lens; if (g) { g.style.visibility = l ? "visible" : "hidden"; if (l) { g.style.width = g.style.height = `${l.r * 2}px`; g.style.transform = `translate(${l.x - l.r}px, ${l.y - l.r}px)`; } }
  }, []);
  const soon = useRef(0);
  const later = useCallback(() => { if (slow.current.idle && !slow.current.busy) return; /* the water draws the next frame anyway */ cancelAnimationFrame(soon.current); soon.current = requestAnimationFrame(() => paint()); }, [paint]);
  const fit = useCallback(() => {
    const p = poster.current?.getBoundingClientRect(), s = stage.current?.getBoundingClientRect(); if (!p || !s || !p.width) return;
    box.current = { w: s.width, h: s.height, x: p.left - s.left + p.width / 2, y: p.top - s.top + p.height / 2, r: p.width / 2 / 1.1 }; // the picture has a tenth of air round the ball
    const b = box.current; for (const [k, v] of [["--bx", b.x], ["--by", b.y], ["--br", b.r]] as const) stage.current!.style.setProperty(k, `${v}px`);
    paint();
  }, [paint]);
  const hold = useRef<{ x: number; y: number; lat: number; lon: number; moved: boolean; id: number; /** it was still turning, and this finger stopped it */ caught: boolean; /** what was on the screen when it came down */ phase: Phase; trail: Trail } | null>(null);
  /** An answer that landed while a hand held the globe: once the hand is off, it must be in sight. */ const landed = useRef<Spot[] | null>(null);
  /** Brings places that are out of sight round to the front, at once. If they can already be seen, the globe stays where it is. */
  const face = useCallback((to: Spot, all: Spot[]) => {
    const c = m.current; if (c.glide && !unseen(rests(c, c.glide), all)) return; // still gliding, and it comes to rest with them in sight
    c.glide = null; if (unseen(c, all)) Object.assign(c, { lat: Math.max(-55, Math.min(55, to.lat)), lon: to.lon });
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
  /** Time in your hand. `trip` and `far`: this wave going out. `end`: as far as the slider goes. `at` follows `want`, so small steps look smooth. `rest`: the answer, as it stands with the slider at the start. */
  const pull = useRef({ trip: null as Float32Array | null, far: null as Float64Array | null, end: 1, at: 0, want: 0, r: null as Result | null, rest: {} as Partial<Clay> }), hours = useRef<HTMLOutputElement>(null), slider = useRef<HTMLInputElement>(null);
  const notes = useRef<Notes | null>(null), [sound, setSound] = useState(false), /** the hour the gauges were last told */ hour = useRef(0);
  useEffect(() => { const n = (notes.current = new Notes()), wake = () => n.wake(); setSound(n.on); addEventListener("pointerup", wake); addEventListener("keydown", wake); return () => { removeEventListener("pointerup", wake); removeEventListener("keydown", wake); }; }, []);
  /** The gauges that the wave has reached by this hour are lit: they come on in the last quarter hour before it, and are bright when it is there. */
  const light = useCallback((r: Pick<Solved, "gauges" | "broken">, h: number) => {
    for (const i of reached(r.gauges, hour.current, h)) { if (!still()) { m.current.hits[i] = 1; stirs.current(); } notes.current?.play(r.gauges[i]!.hours); buzz(); }
    hour.current = h; m.current.clay.beads = r.gauges.map((g) => ({ lat: g.lat, lon: g.lon, bad: g.place === r.broken, lit: Math.max(0, Math.min(1, (h - g.hours + .3) / .28)) })); }, []);
  const stirs = useRef(() => {});
  const frame = useRef(0); // the next frame of the wave going out
  const calm = useCallback(() => {
    run.current++; cancelAnimationFrame(frame.current); Object.assign(flight.current, { on: false, sent: 0 }); Object.assign(slow.current, { busy: 0, n: 0, calm: false }); wake.current(); // a new wave: this machine gets a new chance
    m.current.clay = { ...CALM }; m.current.hits = []; m.current.to = null; hour.current = 0; landed.current = null;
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
    const end = () => {
      const p = pull.current; if (p.trip) { if (told.current.trips[0] !== p.trip) trip(0, p.trip); p.far = reach(p.trip); p.end = endOf(p.far, last); }
      hour.current = 0; Object.assign(p, { at: 0, want: 0, r, rest: { waves: c.waves, beads: c.beads, pin: c.pin, out: 0, fall: 0, patch: 1, lens: 1, lift: sure ? .55 : 0 } }); setResult(r); setPhase("done");
      const guess = round.current?.guess; if (guess) { const { won } = verdict(guess, f?.pin ?? null, sure, r.source); setTally((t) => ({ you: t.you + Number(won === "you"), app: t.app + Number(won === "app") })); }
    };
    Object.assign(c, { out: 0, beads: beads(r, 1), pin: null, patch: 0, lens: 0 }); setPhase("back");
    const show = () => { if (hold.current) landed.current = spots; else { landed.current = null; face(middle, spots); } }; show(); // never moves under a hand
    // The rings are back where they started, so the pin is there too, and so is the answer.
    const meet = () => { show(); /* it may have been flung away while the rings came in */ at.now = start; rings(); Object.assign(c, { lift: sure ? (still() ? .55 : 1) : 0, patch: 1, pin: sure ? r.found!.pin : null, fall: sure && !still() ? .35 : 0, source: r.source }); end(); paint();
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
    if (f.solved) { f.end ||= Math.max(f.out, endOf(f.far, f.last)); const near = f.out < EDGE && f.end > EDGE; f.out += ((near ? EDGE : f.end) - f.out) * Math.min(1, (near ? 1 : 1.7) * dt / Math.max(dt, (near ? OUT_S * .85 : OUT_S) - f.t)); /* it slows down as it comes in */ } else f.out += dt * Math.max(14, 68 - f.t * 18);
    f.hours = hoursAt(f.far, f.out);
    c.waves = [{ layer: 0, hours: f.hours }];
    if (f.solved && f.sent < Math.min(12, f.solved.trips.length)) trip(f.sent + 1, f.solved.trips[f.sent++]!); // one a frame, so nothing stutters
    if (f.solved) light(f.solved, f.hours);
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
    /** The gauge maps of these waves did not come. Only the wave on screen matters. */
    const lost = (ids: number[]) => {
      if (!want.current?.id || !ids.includes(want.current.id)) return; const g = round.current;
      if (g) { g.failed = true; if (g.guess) { g.guess = null; setGame({ guess: null, mark: g.mark }); setNote("The gauge maps did not load. Check your connection, then press it again."); setPhase("guess"); } return; } // the round and the score stay
      rest(); setNote("The gauge maps did not load. Check your connection and try again."); setPhase("ready"); paint();
    };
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
        const w = want.current; if (!w || w.id !== t.id || (!w.id && kmBetween(w.at, t.source) > 200)) return; // from a wave that was left
        pull.current.trip = t.trip; if (round.current) return; c.source = t.source;
        if (still() || !flight.current.on) return;
        trip(0, t.trip); Object.assign(flight.current, { t: 0, hours: 0, out: 0, end: 0, far: reach(t.trip) }); Object.assign(c, { out: 1, lift: 1 });
        setPhase("out"); flight.current.was = performance.now(); slow.current.busy = 1; slow.current.loop = slow.current.idle; cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(step.current);
      } else if (t.type === "hide-solved") {
        const r = { ...t, hidden: true };
        if (flight.current.on && !still()) Object.assign(flight.current, { solved: r, last: Math.max(...t.gauges.map((g) => g.hours)) }); else done.current(r);
      } else if (t.type === "event-solved") {
        lost(asked.current.solved(t.id)); if (want.current?.id !== t.id) return; const e = now.current.events.find((x) => x.id === t.id)!, r = { ...t, source: e.source, hidden: false }, g = round.current;
        if (g) { if (g.solved) return; g.solved = r; if (g.guess) done.current(r); return; }
        if (flight.current.on && !still()) Object.assign(flight.current, { solved: r, last: Math.max(...t.gauges.map((g) => g.hours)) }); else done.current(r);
      } else if (t.type === "not-sea") {
        if (picks.current > 0 && picks.current < 20) return latest.current.any();
        if (latest.current.nudge()) return;
        rest(); setNote(t.cutOff ? "No gauge can hear that water. Tap the open sea." : LAND_NOTE); setPhase("ready"); paint();
      } else if (t.type === "failed" && t.during !== "prepare" && t.during !== "warm") {
        if (t.during === "open") return setPhase("error"); if (t.during === "event") return lost(asked.current.failed());
        rest(); setNote("That one went wrong on my side. Try another spot."); setPhase("ready"); paint();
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
    if (keyed.current && (phase === "done" || phase === "ready" || phase === "guess") && document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [phase, aim]);
  const found = result?.found ?? null, sure = found?.answered ?? false, miss = result && found ? kmBetween(found.pin, result.source) : null;
  const begin = () => { calm(); round.current = null; setGame(null); setClock(null); setNote(""); setResult(null); setPhase("working"); pull.current.r = null; shift.current.asks?.forget(); shift.current.gauge = -1; m.current.to = null; hold.current = null; m.current.grabbed = false; m.current.glide = null; if (box.current.w > 899) m.current.sharp = Math.min(1.5, m.current.sharp); }; // fewer dots while it moves, all of them once it rests
  /** Before the map is in, a tap waits for it. */
  const whenOpen = (f: () => void) => { if (now.current.events.length) f(); else { pending.current = f; setPhase("working"); } };
  function find(e: EventFile) {
    begin(); setHidden(null); setEvent(e);
    history.replaceState(null, "", e.id === OPENER ? location.pathname : `?wave=${e.id}`);
    m.current.clay.beads = e.gauges.map((g) => ({ lat: g.lat, lon: g.lon, lit: 0 }));
    Object.assign(flight.current, { on: true, t: 0, hours: 0, last: 0, solved: null, sent: 0 });
    want.current = { id: e.id, at: e.source }; void view.current?.sharpen(e.source); face(e.source, [e.source]); paint(); ask({ type: "event", id: e.id });
  }
  function hide(spot: Spot, broken = false, keep = broken, why = "") { // keep: the same small clock mistakes as last time
    const v = view.current; if (!v) return;
    if (!v.isSea(spot)) {
      stray.current = { from: spot, deg: 0, why: v.onMap(spot) ? MOVED.land : MOVED.pole };
      if (!nudge()) { setNote(LAND_NOTE); setPhase((p) => (p === "working" ? "ready" : p)); }
      return;
    }
    if (!why) stray.current = { from: spot, deg: 0, why: MOVED.quiet };
    if (!keep) seed.current = Math.floor(Math.random() * 1e6) + 1;
    if (broken) setBefore(sure ? miss : null);
    begin(); setNote(why); setHidden(spot); history.replaceState(null, "", location.pathname);
    m.current.clay.source = spot; want.current = { at: spot }; Object.assign(flight.current, { on: !broken, t: 0, hours: 0, last: 0, solved: null, sent: 0 });
    void v.sharpen(spot); /* so the magnifier's map is here before the answer */ paint(); ask({ type: "hide", spot, seed: seed.current, broken });
  }
  /** The nearest open water to the tap, further out each time I am asked again. False when there is none in reach. */
  function nudge() {
    const v = view.current, { from, why } = stray.current, rad = Math.PI / 180; if (!v) return false;
    for (let d = stray.current.deg + .5; d < 40; d += .5) for (let b = 0; b < 360; b += 10) {
      const a = from.lat * rad, c = d * rad, lat = Math.asin(Math.sin(a) * Math.cos(c) + Math.cos(a) * Math.sin(c) * Math.cos(b * rad));
      const p = { lat: lat / rad, lon: near(from.lon + Math.atan2(Math.sin(b * rad) * Math.sin(c) * Math.cos(a), Math.cos(c) - Math.sin(a) * Math.sin(lat)) / rad) };
      if (![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([y, x]) => v.isSea({ lat: p.lat + y!, lon: near(p.lon + x!) }))) continue; // open water, not a lake or a creek
      stray.current.deg = d; hide(p, false, false, why); return true;
    }
    return false;
  }
  function any() {
    for (let i = 0; i < 200; i++) { // Somewhere on the side you are looking at.
      const p = { lat: Math.max(-60, Math.min(60, m.current.lat + Math.random() * 80 - 40)), lon: near(m.current.lon + Math.random() * 100 - 50) }; if (kmBetween({ lat: m.current.lat, lon: near(m.current.lon) }, p) < (RIM - 6) * 111.2 && view.current?.isSea(p)) { picks.current++; return hide(p); } }
  }
  latest.current = { find, any, nudge };
  const pick = () => { m.current.glide = null; /* the ring must stay on the place it points at */ setAim(true); setNote(""); setRing(!!view.current?.isSea({ lat: m.current.lat, lon: near(m.current.lon) })); };
  const again = () => { pick(); rest(); pull.current.r = null; /* a slider still catching up must not bring the old answer back */ want.current = null; round.current = null; setGame(null); setClock(null); setNote(""); setResult(null); setHidden(null); setPhase("ready"); history.replaceState(null, "", location.pathname); paint(); };

  /** Shows the wave this far out. At 0 the answer is back, just as it was. */
  const shown = useCallback((out: number) => {
    const p = pull.current, c = m.current.clay; if (!p.r || !p.far) return;
    if (out <= 0) { Object.assign(c, p.rest); m.current.hits = []; hour.current = 0; m.current.sharp = 2; if (hours.current) hours.current.textContent = PULL; return; }
    const h = hoursAt(p.far, out), close = Math.max(0, 1 - out / 14); light(p.r, h);
    Object.assign(c, { waves: [{ layer: 0, hours: h }], out: 1, lift: 1, fall: 0, pin: p.rest.pin, patch: close, lens: close }); if (hours.current) hours.current.textContent = gap(h);
  }, [light]);
  const drag = (v: number) => {
    const p = pull.current, el = slider.current!; if (!p.r || !p.far) return;
    if (!p.at && !p.want) { run.current++; slow.current.busy = 0; if (box.current.w > 899) m.current.sharp = Math.min(1.5, m.current.sharp); } // the hand takes over from whatever still moved
    p.want = v / 1000 * p.end; el.style.setProperty("--p", `${v / 10}%`); el.setAttribute("aria-valuetext", v ? `${gap(hoursAt(p.far, p.want))} after the wave began` : "The answer");
    if (still()) { p.at = p.want; shown(p.at); later(); } else stir();
  };

  /** Beat the app: the gauges of a real wave light one by one, with no name and no start. */
  const replay = (h: number) => {
    const g = round.current; if (!g) return; light({ gauges: g.gauges, broken: null }, h); const i = g.gauges.findLastIndex((x) => x.hours <= h), x = g.gauges[i], el = slider.current;
    if (clue.current) clue.current.textContent = !x ? "Watch the gauges." : i ? `${placeName(x.place)}, +${gap(x.hours - g.gauges[0]!.hours)}` : `${placeName(x.place)} first`;
    if (el) { el.value = String(h / g.end * 1000); el.style.setProperty("--p", `${h / g.end * 100}%`); el.setAttribute("aria-valuetext", x ? `${g.gauges.filter((q) => q.hours <= h).length} of ${g.gauges.length} gauges reached. ${clue.current?.textContent}` : "Before the first gauge"); }
  };
  const lights = () => { const g = round.current; if (!g) return; run.current++; slow.current.busy = 0; hour.current = 0; if (still()) { replay(g.end); later(); } else { replay(0); play(LIGHTS_S, (d) => replay(d * g.end), () => {}); } };
  const slideTo = (v: number) => { const g = round.current; if (!g) return; run.current++; slow.current.busy = 0; replay(v / 1000 * g.end); later(); };
  const guessing = game !== null && phase === "guess";
  useEffect(() => { if (guessing) lights(); }, [guessing]); // eslint-disable-line react-hooks/exhaustive-deps -- once a round, when its slider is there
  function challenge() {
    if (!order.current.length) order.current = bag(); const id = order.current.shift(), e = now.current.events.find((x) => x.id === id); if (!e) return;
    begin(); setHidden(null); setEvent(e); history.replaceState(null, "", location.pathname);
    const gauges = clues(e); round.current = { gauges, end: gauges.at(-1)!.hours + .1, mark: null, guess: null, solved: null, failed: false }; want.current = { id: e.id, at: e.source };
    const c = middleOf(gauges); Object.assign(m.current, { lat: Math.max(-40, Math.min(40, c.lat)), lon: c.lon }); m.current.clay.beads = gauges.map((g) => ({ lat: g.lat, lon: g.lon, lit: 0 })); paint();
    setGame({ guess: null, mark: null }); setPhase("guess"); ask({ type: "event", id: e.id });
  }
  /** The visitor's pin. It can be moved as often as they like. */
  const mark = (p: Spot) => {
    const g = round.current, v = view.current; if (!g || g.guess || !v) return;
    if (!v.isSea(p)) { setNote(v.onMap(p) ? LAND_NOTE : "My map stops at 75 degrees north and south. Tap another sea."); return; }
    g.mark = p; m.current.clay.guess = p; setNote(""); setGame({ guess: null, mark: p }); buzz(); later();
  };
  /** Now it counts, and only now may the app's answer be seen. */
  const lock = () => {
    const g = round.current; if (!g?.mark || g.guess) return; run.current++; slow.current.busy = 0; g.guess = g.mark; setNote(""); setGame({ guess: g.mark, mark: g.mark }); replay(g.end);
    if (g.solved) return done.current(g.solved); if (g.failed) { g.failed = false; ask({ type: "event", id: want.current!.id! }); } setPhase("working"); later();
  };

  /** What the hand set going: the water under a finger, the turning globe and the time slider. It has its own clock, and draws only when nothing else does. */
  const hand = useRef({ id: 0, was: 0 });
  const stir = useCallback(() => {
    const h = hand.current; if (h.id) return; h.was = performance.now();
    const next = (now: number) => {
      const s = m.current, dt = since(h.was, now); h.was = now; h.id = 0;
      const more = !!s.press && pressOn(s.press, dt); if (s.press && !more && !s.press.down) s.press = null;
      if (s.glide && !glideOn(s, s.glide, dt)) s.glide = null;
      const p = pull.current, pulling = !!p.r && p.at !== p.want;
      if (pulling) { p.at += (p.want - p.at) * (1 - Math.exp(-dt / .07)); if (Math.abs(p.want - p.at) < .15) p.at = p.want; shown(p.at); }
      const flash = s.hits.some((x) => x > 0); if (flash) s.hits = s.hits.map((x) => Math.max(0, x - dt / .7));
      const going = !!s.to && !!s.clay.pin && follow(s.clay.pin, s.to, dt);
      if (more || flash || going || s.glide || (pulling && p.at !== p.want)) h.id = requestAnimationFrame(next);
      if (!slow.current.busy && !slow.current.idle) paint();
    };
    h.id = requestAnimationFrame(next);
  }, [paint, shown]); stirs.current = stir;
  useEffect(() => () => cancelAnimationFrame(hand.current.id), []);
  /** The finger is off the water, with a splash if a wave leaves. */
  const letGo = (splash: boolean) => { const p = m.current.press; if (!p) return; if (still()) { m.current.press = null; later(); return; } p.down = false; if (splash) { p.deep = Math.max(p.deep, .6); p.splash = 0; } stir(); };

  /** One clock in your hand. `clock`: the gauge, how far its time is pulled, and what the engine last said about it. */
  const [clock1, setClock] = useState<{ gauge: number; by: number; found: Solved["found"] } | null>(null), clockSlider = useRef<HTMLInputElement>(null);
  const shift = useRef({ helper: null as Worker | null, asks: null as Newest<{ of: number; gauge: number; by: number }> | null, of: 0, r: null as Result | null, gauge: -1, /** what this hold has asked for */ asked: new Set<number>() });
  useEffect(() => () => { shift.current.helper?.terminate(); }, []);
  const came = useRef<(a: Moved) => void>(() => {}); came.current = (a) => {
    const s = shift.current, r = pull.current.r, c = m.current.clay; if (a.of !== s.of || r !== s.r || !r || a.gauge !== s.gauge || !s.asked.has(a.by)) return; // an answer about a clock that has been let go
    const ok = a.found?.answered ?? false, start = a.found?.startHours ?? 0; view.current?.setPatch(a.found?.patch ?? null, a.strength, a.map);
    c.waves = r.gauges.slice(0, 12).map((g, i) => ({ layer: i + 1, hours: g.hours + (i === a.gauge ? a.by / 60 : 0) - start })); c.lift = ok ? .55 : 0;
    m.current.to = ok ? a.found!.pin : null; c.pin = ok ? (c.pin && !still() ? { ...c.pin } : a.found!.pin) : null;
    setClock({ gauge: a.gauge, by: a.by, found: a.found }); if (still()) later(); else stir();
  };
  /** Puts the answer back just as it was. */
  const putBack = () => { shift.current.asks?.forget(); shift.current.gauge = -1; m.current.to = null; Object.assign(m.current.clay, pull.current.rest); view.current?.setPatch(told.current.patch, told.current.strength); };
  /** Takes hold of one gauge's clock. The one before it goes back to its own time. */
  const take = (gauge: number) => {
    const s = shift.current, r = pull.current.r, set = limits.current; if (!r || !set || gauge === s.gauge) return; // it is in your hand already
    run.current++; slow.current.busy = 0; m.current.sharp = 2; Object.assign(pull.current, { at: 0, want: 0 }); shown(0); putBack(); s.gauge = gauge; s.asked.clear();
    if (s.r !== r) { // a new wave: the helper gets its maps once
      s.r = r; s.of++; const clocks = r.gauges.map((g, i) => ({ hours: g.hours, trip: r.trips[i]! })), here = (a: { of: number; gauge: number; by: number }) => { came.current({ ...a, ...moved(clocks, a.gauge, a.by, set) }); s.asks!.came(); };
      if (!s.helper) try { s.helper = new Worker(new URL("./retime.worker.ts", import.meta.url), { type: "module" }); } catch { /* it is worked out on the page instead */ }
      const w = s.helper; s.asks = new Newest((a) => { if (s.helper) s.helper.postMessage(a satisfies MoveAsk); else setTimeout(() => here(a)); });
      if (w) { const asks = s.asks; w.onmessage = ({ data }: MessageEvent<Moved>) => { came.current(data); asks.came(); }; w.onerror = () => { s.helper = null; asks.came(); }; w.postMessage({ of: s.of, clocks, settings: set } satisfies MoveAsk); }
    }
    m.current.clay.beads = r.gauges.map((g, i) => ({ lat: g.lat, lon: g.lon, lit: 1, bad: i === gauge }));
    const both = [r.gauges[gauge]!, r.found?.answered ? r.found.pin : r.source], mid = middleOf(both); if (kmBetween(mid, both[0]!) < RIM * 111.2) face(mid, both); else m.current.glide = null; // the gauge and the answer, both in sight if they can be
    setClock({ gauge, by: 0, found: r.found }); later();
  };
  const pullClock = (by: number) => {
    const s = shift.current, el = clockSlider.current; if (el) { el.style.setProperty("--a", `${50 + Math.min(0, by) / MOST * 50}%`); el.style.setProperty("--p", `${50 + Math.max(0, by) / MOST * 50}%`); }
    if (hours.current) hours.current.textContent = late(by); s.asked.add(by); s.asks?.ask({ of: s.of, gauge: s.gauge, by });
  };
  const letClock = () => { putBack(); setClock(null); later(); };
  useEffect(() => { const el = clockSlider.current; if (!el) return; el.value = "0"; el.style.setProperty("--a", "50%"); el.style.setProperty("--p", "50%"); if (hours.current) hours.current.textContent = late(0); if (keyed.current) el.focus({ preventScroll: true }); }, [clock1?.gauge]);
  /** The gauge under a tap on an answer, if there is one. */
  const gaugeAt = (e: React.PointerEvent) => {
    const r = pull.current.r, b = canvas.current!.getBoundingClientRect(); if (now.current.phase !== "done" || !r) return -1; let best = -1, near = shift.current.gauge < 0 ? TOUCH : TOUCH_MOVING;
    const l = view.current?.lens, x = e.clientX - b.left, y = e.clientY - b.top, glass = (u: number, v: number) => !!l && Math.hypot(u - l.x, v - l.y) <= l.r; // a tap in the magnifier only means what shows in it
    r.gauges.forEach((g, i) => { const q = view.current?.through(g); if (!q || (glass(x, y) && !glass(q[0], q[1]))) return; const d = Math.hypot(q[0] - x, q[1] - y); if (d < near) { near = d; best = i; } }); return best;
  };

  const mayDrop = () => ["ready", "done", "guess"].includes(now.current.phase), put = (p: Spot) => { if (now.current.phase === "guess") return mark(p); picks.current = 0; whenOpen(() => hide(p)); };
  // Drag turns the globe. A tap that did not move hides a wave, or on an answer takes hold of a gauge.
  const spotAt = (e: React.PointerEvent) => { const b = canvas.current!.getBoundingClientRect(); return view.current?.place(e.clientX - b.left, e.clientY - b.top) ?? null; };
  const down = (e: React.PointerEvent) => {
    if (e.isPrimary && !e.button) hold.current = { x: e.clientX, y: e.clientY, lat: m.current.lat, lon: m.current.lon, moved: false, id: e.pointerId, caught: !!m.current.glide, phase: now.current.phase, trail: [] }; else return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId); // so letting go outside the globe is heard too
    m.current.glide = null; const p = !hold.current.caught && gaugeAt(e) < 0 && mayDrop() ? spotAt(e) : null; if (p && view.current?.isSea(p)) { m.current.press = pressed(p, still()); if (still()) later(); else stir(); } };
  const move = (e: React.PointerEvent) => {
    const h = hold.current, v = view.current, s = m.current; if (!v || (h && h.id !== e.pointerId)) return;
    if (!h || !e.buttons) {
      if (h) drop(e); // let go outside the globe
      if (e.pointerType === "mouse") { const p = spotAt(e); canvas.current!.style.cursor = p && v.isSea(p) ? "pointer" : ""; }
      return;
    }
    const dx = e.clientX - h.x, dy = e.clientY - h.y; if (!h.moved && Math.hypot(dx, dy) < 8) { const p = m.current.press && spotAt(e); if (p && v.isSea(p)) m.current.press!.at = p; return; }
    if (!h.moved) { h.moved = s.grabbed = true; setRing(false); letGo(false); canvas.current!.style.cursor = "grabbing"; }
    const k = 60 / v.radius; s.lat = turned(h.lat + dy * k); s.lon = h.lon - dx * k; h.trail.push({ t: e.timeStamp, lat: s.lat, lon: s.lon }); later();
  };
  /** An answer came while the hand had the globe. Now the hand is off it, so the answer comes into sight if it is not. */
  const show = () => { const all = landed.current; landed.current = null; if (all) { face(middleOf(all), all); later(); } };
  const up = (e: React.PointerEvent) => {
    const h = hold.current; if (h && h.id !== e.pointerId) return; /* a second finger */ hold.current = null; m.current.grabbed = false; canvas.current!.style.cursor = ""; if (h?.moved && !still()) m.current.glide = released(h.trail, e.timeStamp); show(); if (m.current.glide) stir();
    const tap = !!h && !h.moved && !h.caught && h.phase === now.current.phase; /* a press that began before the answer came means nothing on it */ const g = tap ? gaugeAt(e) : -1; if (g >= 0) { letGo(false); take(g); return; }
    const p = tap && mayDrop() ? spotAt(e) : null;
    letGo(!!p && !!view.current?.isSea(p)); if (p) put(p);
  };
  const drop = (e: React.PointerEvent) => { if (hold.current && hold.current.id !== e.pointerId) return; hold.current = null; m.current.grabbed = false; letGo(false); show(); };
  /** The same by keyboard: arrows push the globe, Enter or Space presses the sea in the middle of it. */
  const middle = () => ({ lat: m.current.lat, lon: near(m.current.lon) });
  const struck = useRef(false);
  const keyDown = (e: React.KeyboardEvent) => {
    const s = m.current, g = pushed(e.key, s.glide); if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (g) { e.preventDefault(); setRing(false); if (still()) { s.lat = turned(s.lat + g.lat * .38); s.lon += g.lon * .38; later(); } else { s.glide = g; stir(); } }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat && mayDrop() && (struck.current = true) && view.current?.isSea(middle())) { s.glide = null; s.press = pressed(middle(), still()); if (still()) later(); else stir(); } }
  };
  const keyUp = (e: React.KeyboardEvent) => { if ((e.key !== "Enter" && e.key !== " ") || !struck.current) return; struck.current = false; if (!mayDrop()) return; m.current.glide = null; letGo(!!m.current.press); put(middle()); };

  const busy = phase === "working" || phase === "out" || phase === "back", spotWord = result?.hidden ? "from where you hid it" : "from the recorded source";
  const duel = game?.guess && result && phase === "done" ? verdict(game.guess, found?.pin ?? null, sure, result.source) : null;
  const said = clock1 ? "You are moving one gauge’s clock." : duel ? `${VERDICTS[duel.won]} ${duel.won === "you" && !sure ? "The app can’t tell. " : ""}You: ${km(duel.you)} from the recorded source. ${duel.app === null ? "" : sure ? `The app: ${km(duel.app)}.` : `Its best single spot: ${km(duel.app)}.`} This was ${eventName(event!)}.` : sure ? `The pin is ${km(miss!)} ${spotWord}.` : `The app can’t tell where this wave began.${result && settings ? ` ${whyText(found, settings)}` : ""}`;
  const lucky = result?.hidden && miss !== null && miss < 1 ? " My pin hit your exact map square. That was luck." : "";
  const brokenLine = result?.broken ? <>One clock, {placeName(result.broken)}, was set {BROKEN_MIN / 60} hours wrong. {sure && "I go by the middle clock, so one bad one has less pull. "}{before === null ? `With the right time I could not tell${sure ? "" : " either"}.` : <>With the right time I was <b>{km(before)}</b> off.</>}</> : null;
  /** While a clock is being moved, the words are about that. */
  const it = clock1 && result ? { ...clock1, name: placeName(result.gauges[clock1.gauge]!.place), ok: clock1.found?.answered ?? false, off: clock1.found ? kmBetween(clock1.found.pin, result.source) : null } : null;
  const itLine = it && <p>{it.by ? <><b className="wrap">{it.name}</b>’s clock is {late(it.by)}. Before that {sure ? <>I was <b>{km(miss!)}</b> off.</> : "I could not tell."}</> : <>Slide <b className="wrap">{it.name}</b>’s clock early or late. The other {result!.gauges.length - 1} stay as they are, and I search again.</>}</p>;
  const real = () => whenOpen(() => find(now.current.events.find((e) => e.id === OPENER)!));

  return (
    <main>
      <section ref={stage} className="stage" data-phase={phase} data-live={live} data-answered={phase === "done" ? String(sure) : undefined}>
        <div className="slot" aria-hidden="true">
          <img ref={poster} src="/look/opening.webp" alt="" fetchPriority="high" onLoad={fit} />
        </div>
        <canvas key={plain ? "plain" : "clay"} ref={canvas} role="img" tabIndex={0} onKeyDown={keyDown} onKeyUp={keyUp} onBlur={() => letGo(false)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={drop}
          aria-label={phase === "guess" ? "Globe with the gauges of a hidden wave. Tap the sea where you think it began, and tap again to move your pin. By keyboard, the arrows turn it and Enter puts your pin in the middle." : result && phase === "done" ? `Globe. ${said}` : "Globe of the sea floor. Tap the sea to hide a wave. By keyboard, the arrows turn it and Enter hides a wave in the middle."} />
        <span className="aim" aria-hidden="true" />
        <span ref={glass} className="lens" aria-hidden="true" />
        <div className="slot over">
          {phase === "ready" && aim && ring && <span className="ring" aria-hidden="true" />}
          {note && <p role="alert" className="note">{note}</p>}
        </div>
        <Nav />
        <p className="hush" role="status">{phase === "done" && result ? said : phase === "guess" ? (game?.mark ? "Your pin is in. Put it somewhere else, or press This is my guess." : "A real wave, name hidden. Put your pin where you think it began.") : busy ? "Working it out." : phase === "error" ? "The map did not load. Check your connection, then reload the page." : ""}</p>
        <div className="say">
          {phase === "done" && result && it ? <div key="clock" className="moving">
              <h1 className="answer">{it.ok ? <><span className={it.off! >= 1000 ? "figure long" : "figure"}>{km(it.off!)}</span> {spotWord}</> : <span className="figure words">Can’t tell</span>}</h1>
              {itLine}{!it.ok && <p>{whyText(it.found, settings!)}</p>}
            </div>
            : duel ? <div key="duel" className="duel">
              <h1 className="answer">{VERDICTS[duel.won]}</h1>
              <p className="both"><span><b>{km(duel.you)}</b> you</span>{duel.app !== null && <span className={sure ? "app" : undefined}><b>{km(duel.app)}</b> {sure ? "the app" : "its best spot"}</span>}</p>
              <p>From the recorded source of {eventName(event!)}. {duel.won === "none" ? "Nobody gets the point. " : !sure && "The app can’t tell, so the point is yours. "}{event!.group === "fresh" ? `This is one of the ${score.events} waves in my test.` : GROUPS[event!.group].line}{tally.you + tally.app > 0 && <> So far: you {tally.you}, app {tally.app}.</>}</p>
            </div>
            : phase === "guess" ? <div key="guess" className="guess"><h1>Where did<br /><i>it begin?</i></h1><p>{game?.mark ? "Tap again to move your pin. When you are sure, press the red button." : "Each gauge lights when a real wave gets there. Tap the sea where you think it began."} I had seen most of these waves before.</p><p ref={clue} className="clock" aria-hidden="true">Watch the gauges.</p></div>
            : phase === "done" && result ? (sure ? <div key="found">
              <h1 className="answer"><span className={miss! >= 1000 ? "figure long" : "figure"}>{km(miss!)}</span> {spotWord}</h1>
              <p>{result.broken ? brokenLine : result.hidden ? <>On {score.events} real waves my middle miss was <b>{km(score.medianKm)}</b>: half were closer, half further. Here I had {result.gauges.length} gauge clocks, each a little wrong on purpose.</>
                : event!.id === OPENER ? <>I picked {eventName(event!)} because it went well. My middle miss on {score.events} real waves is <b>{km(score.medianKm)}</b>, and <span className="nb">{km(score.answeredMedianKm)}</span> on the {score.answered} I answered.</>
                : <>{eventName(event!)}. {miss! > 1000 ? "This one fooled me." : `Found from ${result.gauges.length} arrival times.`} {GROUPS[event!.group].line}</>}{lucky}</p>
            </div> : <div key="unsure">
              <h1 className="answer"><span className="figure words">Can’t tell</span></h1>
              {result.broken && <p>{brokenLine}</p>}<p>{!result.hidden && `${eventName(event!)}. `}{whyText(found, settings!)}{miss !== null && <> My best single spot was <b>{km(miss)}</b> {spotWord}.</>}{!result.hidden && ` ${GROUPS[event!.group].line}`}</p>
            </div>)
            : phase === "error" ? <><h1>The map did not load.</h1><p>Check your connection, then reload the page.</p></>
            : busy ? <div key="busy"><h1 className="busy">{game ? <>Your pin is in.<br /><i>My turn.</i></> : phase === "back" ? <>Now I run it<br /><i>backwards.</i></> : <>There it goes.<br /><i>I only see the clocks.</i></>}</h1><p ref={clock} className="clock" aria-hidden="true">{phase === "working" ? "\u00a0" : null}</p></div>
            : aim ? <div key="aim"><h1>Tap any sea.<br /><i>I’ll find<br />your spot.</i></h1><p>Your tap starts a wave there. I only get to see when it reaches the tide gauges. Drag to turn the globe.</p></div>
            : <div key="ask"><h1>Hide a tsunami.<br /><i>I’ll find where<br />it began.</i></h1><p>This looks back at old waves. It is not a live warning. I work backwards from the times a wave reached the tide gauges.</p></div>}
        </div>
        {(busy || phase === "done" || phase === "guess") && <div className="time">
          {phase === "guess" && <Fragment key="guess"><output aria-hidden="true">Slide to replay</output>
          <span className="track">
            {round.current?.gauges.map((g) => <i key={g.place} style={{ "--x": g.hours / round.current!.end } as React.CSSProperties} />)}
            <input ref={slider} type="range" min={0} max={1000} defaultValue={0} aria-label="Replay the gauges" onInput={(e) => slideTo(+e.currentTarget.value)}
              onKeyDown={(e) => { const d = { ArrowRight: 25, ArrowUp: 25, ArrowLeft: -25, ArrowDown: -25 }[e.key]; if (!d) return; e.preventDefault(); const el = e.currentTarget; slideTo(Math.max(0, Math.min(1000, +el.value + d))); }} />
          </span></Fragment>}
          {phase === "done" && result && it && <Fragment key="clock"><output ref={hours} aria-hidden="true">{late(0)}</output>
          <span className="track two"><i style={{ "--x": .5 } as React.CSSProperties} />
            <input ref={clockSlider} type="range" min={-MOST} max={MOST} defaultValue={0} aria-label={`${it.name}: move this clock`} aria-valuetext={`${late(it.by)}. ${it.ok ? `The pin is ${km(it.off!)} ${spotWord}` : "Can’t tell"}`} onInput={(e) => pullClock(+e.currentTarget.value)}
              onKeyDown={(e) => { const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (!d) return; e.preventDefault(); const el = e.currentTarget; el.value = String(+el.value + d); pullClock(+el.value); }} />
          </span></Fragment>}
          {phase === "done" && result && !it && <Fragment key={`${result.source.lat} ${result.source.lon} ${result.broken}`}><output ref={hours} aria-hidden="true">{PULL}</output>
          <span className="track">
            {pull.current.far && result.gauges.map((g) => <i key={g.place} style={{ "--x": Math.min(1, farAt(pull.current.far!, g.hours) / pull.current.end) } as React.CSSProperties} />)}
            <input ref={slider} type="range" min={0} max={1000} defaultValue={0} aria-label="Pull the wave out and back" aria-valuetext="The answer" onInput={(e) => drag(+e.currentTarget.value)}
              onKeyDown={(e) => { const d = { ArrowRight: 25, ArrowUp: 25, ArrowLeft: -25, ArrowDown: -25 }[e.key]; if (!d) return; e.preventDefault(); const el = e.currentTarget; el.value = String(+el.value + d); drag(+el.value); }} />
          </span></Fragment>}
          <button className="sound" aria-pressed={sound} aria-label="Sound" title={sound ? "Sound is on" : "Sound is off"} onClick={() => { notes.current!.turn(!sound); setSound(!sound); }}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 9.2v5.6h3.6L12 19V5L6.6 9.2z" fill="currentColor" /><path d={sound ? "M15.2 9a4.3 4.3 0 0 1 0 6M17.8 6.4a8 8 0 0 1 0 11.2" : "M15.6 9.4l5.2 5.2M20.8 9.4l-5.2 5.2"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>{busy && <span>{sound ? "Sound is on" : "Sound is off"}</span>}
          </button>
        </div>}
        <div className="act">
          {phase === "done" && result && <p className="key">{(it ? it.ok : sure) && <span className="k-pin">{duel ? "App" : "My pin"}</span>}{duel && <span className="k-guess">You</span>}<span className="k-source">{result.hidden ? "You hid it" : "Recorded source"}</span><span className="k-patch">Fits the clocks</span>{(it || result.broken) && <span className="k-bad">{it ? "This clock" : `${BROKEN_MIN / 60} h wrong`}</span>}{!duel && <span className={it ? "k-gauge spare" : "k-gauge"}>{it ? "Other gauges" : "Gauge"}</span>}</p>}
          {phase === "ready" && (aim
            ? <><button key="pick" ref={main} className="main" onClick={() => { picks.current = 0; whenOpen(any); }}>Pick a spot for me</button><button key="real" onClick={real}>Watch a real one</button></>
            : <><button key="try" ref={main} className="main" onClick={pick}>Try it yourself</button><button key="real" onClick={real}>Watch a real one</button></>)}
          {phase === "ready" && <p className="or">The real one is the Bismarck Sea, 2002. On {score.events} real waves my middle miss was {km(score.medianKm)}.</p>}
          {phase === "guess" && <>{game?.mark ? <button key="lock" ref={main} className="main" onClick={lock}>This is my guess</button> : <button key="lights" ref={main} onClick={lights}>Light them again</button>}<button onClick={again}>Leave the game</button></>}
          {phase === "error" && <button ref={main} className="main" onClick={() => location.reload()}>Reload</button>}
          {phase === "done" && result && (it ? <><button ref={main} className="main" onClick={letClock}>Put it back</button><button onClick={() => take((it.gauge + 1) % result.gauges.length)}>Next gauge</button></> : duel ? <><button ref={main} className="main" onClick={challenge}>Next wave</button><button onClick={again}>Hide one yourself</button></> : result.hidden
            ? <><button ref={main} className="main" onClick={again}>Hide another</button><button onClick={() => hide(hidden!, !result.broken, true)}>{result.broken ? "Fix the clock" : "Break one clock"}</button></>
            : <><button ref={main} className="main" onClick={again}>Hide one yourself</button><button onClick={() => find(event!)}>Run it again</button></>)}
          {phase === "done" && result && !!result.found && !(duel && !it) && <p className="or more">{it ? "Or tap another gauge on the globe." : <><button className="word" onClick={() => take(0)}>Move one gauge’s clock</button> <button className="word" onClick={challenge}>Beat the app</button></>}</p>}
        </div>
      </section>
      {how}
      <SixWaves six={six} busy={busy} find={(id) => { stage.current?.scrollIntoView({ behavior: "instant" }); whenOpen(() => find(now.current.events.find((e) => e.id === id)!)); }} />
      <section className="versus"><div className="grid"><h2 className="left">Can you <i>beat it?</i></h2>
        <div className="right"><p>A real wave, its name hidden. Pin where it began, then see my best spot and the recorded source. {FRESH} of the {ROUNDS.length} are from my test. I had seen the rest.</p>
          <button className="main" disabled={busy} onClick={() => { stage.current?.scrollIntoView({ behavior: "instant" }); if (phase !== "guess") whenOpen(challenge); /* a round that is on goes on */ }}>Beat the app</button></div></div></section>
      {children}
    </main>
  );
}
