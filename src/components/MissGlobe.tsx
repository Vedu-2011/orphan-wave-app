"use client";
import { useEffect, useRef } from "react";
import type { Spot } from "../engine/types";
import { drawnLand, EMPTY, Globe, middleOf, type Mark } from "./globe";

/** A still globe for a person's own wave. There is no recorded source to show, and the sea is already loaded. */
export function StillGlobe({ depth: sea, pin, at, patch, gauges, label }: { depth: Uint16Array; pin: Spot | null; at: Spot; patch: Int32Array; gauges: Mark[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!, globe = new Globe(c, Float32Array.from(sea));
    const paint = () => {
      const size = c.clientWidth;
      if (!size) return;
      globe.resize(size, size, size / 2, size / 2, size / 2 - 2); globe.look(middleOf([at, middleOf(gauges)]));
      globe.draw({ ...EMPTY, labels: true, gauges, pin, patch });
    };
    const size = new ResizeObserver(paint); size.observe(c);
    let gone = false; void document.fonts?.ready.then(paint); void drawnLand().then((l) => { if (l && !gone) { globe.land = l; paint(); } });
    return () => { gone = true; size.disconnect(); };
  }, [sea, pin, at, patch, gauges]);
  return <div className="still"><canvas ref={canvas} role="img" aria-label={label} /></div>;
}
