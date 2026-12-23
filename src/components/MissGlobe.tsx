"use client";
import { useEffect, useRef, useState } from "react";
import { openU16 } from "../engine/load";
import type { Spot } from "../engine/types";
import { EMPTY, Globe, middleOf, type Mark } from "./globe";

let sea: Promise<Float32Array> | null = null;
const depth = () => (sea ??= fetch("/data/depth_05deg.u16.gz").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(openU16).then((d) => Float32Array.from(d))
  .catch((e: unknown) => { sea = null; throw e; }));

/** A still globe: pin, recorded source and the gauges used. */
export function MissGlobe({ pin, source, gauges, label }: { pin: Spot; source: Spot; gauges: Spot[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    const c = canvas.current!; let live = true, globe: Globe | null = null;
    const paint = () => {
      if (!live || !globe || !c.clientWidth) return;
      const size = c.clientWidth;
      globe.resize(size, size, size / 2, size / 2, size / 2 - 2); globe.look(middleOf([pin, source, middleOf(gauges)]));
      globe.draw({ ...EMPTY, gauges: gauges.map((g) => ({ ...g, label: "" })), pin, source });
    };
    const size = new ResizeObserver(paint);
    // Only fetch and paint when it is about to be seen.
    const seen = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      seen.disconnect();
      depth().then((d) => { if (live) { globe = new Globe(c, d); size.observe(c); paint(); } }, () => live && setFailed(true));
    }, { rootMargin: "400px" });
    seen.observe(c);
    return () => { live = false; seen.disconnect(); size.disconnect(); };
  }, [pin, source, gauges]);
  return <div className="still"><canvas ref={canvas} role="img" aria-label={label} />{failed && <p>The map did not load. Reload the page to try again.</p>}</div>;
}

/** The same still globe for a person's own wave. There is no recorded source to show, and the sea is already loaded. */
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
    void document.fonts?.ready.then(paint);
    return () => size.disconnect();
  }, [sea, pin, at, patch, gauges]);
  return <div className="still"><canvas ref={canvas} role="img" aria-label={label} /></div>;
}
