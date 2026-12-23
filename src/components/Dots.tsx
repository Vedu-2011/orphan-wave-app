"use client";
import { useRef, useState } from "react";

export type Dot = { x: number; y: number; km: number; text: string; to: string; hollow?: boolean; id: number };
/** Dots on a plot. Point near one to read it, click to open its wave. On a touch screen the first tap reads and the second opens. x and y are 0..1 from the bottom left. */
export function Dots({ dots, label, className, children }: { dots: Dot[]; label: string; className: string; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [on, setOn] = useState<Dot | null>(null), [touch, setTouch] = useState(false), armed = useRef(true);
  const find = (e: React.PointerEvent): Dot | null => {
    const b = box.current!.getBoundingClientRect(); let best: Dot | null = null, d = 26;
    for (const p of dots) { const q = Math.hypot(e.clientX - b.left - p.x * b.width, b.bottom - e.clientY - p.y * b.height); if (q < d) { d = q; best = p; } }
    return best;
  };
  const down = (e: React.PointerEvent) => { const best = find(e), finger = e.pointerType === "touch"; armed.current = !finger || (!!best && best === on); setTouch(finger); setOn(best); };
  return (
    <div className={`plot ${className}`} ref={box} onPointerMove={(e) => e.pointerType !== "touch" && setOn(find(e))} onPointerDown={down} onPointerLeave={(e) => e.pointerType !== "touch" && setOn(null)} onClick={() => on && armed.current && location.assign(on.to)} style={{ cursor: on ? "pointer" : "default" }}>
      {children}
      <div role="img" aria-label={label}>
        {dots.map((p, i) => <i key={i} className={`dot${p.hollow ? " hollow" : ""}${on?.id === p.id ? " on" : ""}`} style={{ left: `${p.x * 100}%`, bottom: `${p.y * 100}%` }} />)}
      </div>
      {on && <p className="tip" style={{ bottom: `calc(${on.y * 100}% + 16px)`, ...(on.x < 0.5 ? { left: `${on.x * 100}%` } : { right: `${(1 - on.x) * 100}%` }) }}>{on.text}{touch && ". Tap again to run it."}</p>}
    </div>
  );
}
