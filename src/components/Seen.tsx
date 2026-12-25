"use client";
import { useEffect, useRef } from "react";

/** Draws its chart in once, the first time it is seen. Without script, or with less motion asked for, it is simply there. */
export function Seen({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!; if (matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < innerHeight) return;
    el.dataset.seen = "no";
    const watch = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { el.dataset.seen = "yes"; watch.disconnect(); } }, { rootMargin: "0px 0px -20% 0px" });
    watch.observe(el); return () => watch.disconnect();
  }, []);
  return <div ref={box} className="seen">{children}</div>;
}
