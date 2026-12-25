"use client";
import { useRef, useState } from "react";
export type SixWave = { id: number; name: string; off: string };

const src = (id: number, size: "" | "-big" | "-small") => `/look/wave-${id}${size}.webp`;
const missed = (w: SixWave) => `${w.off} off${w.id === 2257 ? ", my big miss here" : ""}`;

/** One real wave is huge. Tap another in the list and it takes its place. */
export function SixWaves({ busy, six, find }: { busy: boolean; six: SixWave[]; find: (id: number) => void }) {
  const [at, setAt] = useState(0), [shown, setShown] = useState(0), last = useRef(0), run = useRef<HTMLButtonElement>(null), big = six[at]!, globe = six[shown]!.id;
  const swap = (i: number) => {
    const turn = ++last.current, id = six[i]!.id;
    setAt(i); // The name and the button change at once, so the button always runs the wave that was tapped.
    run.current?.scrollIntoView({ block: "nearest" }); // for the top tiles it sat below the screen, so a tap seemed to do nothing but swap the picture
    // The big picture is fetched first, so there is never a hole where a globe was.
    const img = new Image(); img.sizes = SIZES; img.srcset = set(id); img.src = src(id, "");
    const go = () => { if (turn === last.current) setShown(i); }; img.decode().then(go, go);
  };
  return (
    <section className="six band">
      <div className="grid">
        <div className="head"><h2>Six real waves.<br /><i>Tap to swap.</i></h2>
          <p>One ring for every two hours of travel, bent by the real sea floor. The pin is my answer, and the white dots are tide gauges. A small white ring marks the recorded source, unless a close pin covers it.</p></div>
        <img key={globe} className="huge" src={src(globe, "")} srcSet={set(globe)} sizes={SIZES} alt="" width={1500} height={1500} loading="lazy" decoding="async" />
        <ul className="waves">{six.map((w, i) => <li key={w.id}><button aria-pressed={i === at} onClick={() => swap(i)}>
          <img src={src(w.id, "-small")} alt="" width={200} height={200} loading="lazy" decoding="async" /><strong>{w.name}</strong><span>{missed(w)}</span></button></li>)}</ul>
        <div className="now"><p aria-live="polite"><strong>{big.name}</strong><span>{missed(big)}</span></p>
          <button ref={run} className="main" disabled={busy} onClick={() => find(big.id)}>Run this wave</button></div>
        <p className="foot">I picked these six, mostly because the app does well on them. <a href="/waves">See every wave and every miss</a>.</p>
      </div>
    </section>
  );
}
const SIZES = "(min-width: 900px) 68vw, 112vw";
const set = (id: number) => `${src(id, "")} 900w, ${src(id, "-big")} 1500w`;
