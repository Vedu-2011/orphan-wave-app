/** One short soft note for each gauge the wave reaches, made on the spot. Off until somebody turns it on; the choice is kept on this device. */
const KEY = "orphan-wave-sound", /** a five-note scale, so any two gauges sound well together */ SCALE = [0, 2, 4, 7, 9];
/** The nearer the gauge, the higher the note: from 880 Hz right by the start down to 220 Hz a day away. */
export function pitch(hours: number) {
  const steps = Math.round(10 * Math.exp(-Math.max(0, hours) / 7)); return 220 * 2 ** (Math.floor(steps / 5) + SCALE[steps % 5]! / 12);
}
export class Notes {
  on = false; private ctx: AudioContext | null = null; private free = 0;
  constructor() { try { this.on = localStorage.getItem(KEY) === "on"; } catch { /* a private window: it is just off */ } }
  /** Call this from a tap: browsers only let a page make sound after one. */
  turn(on: boolean) { this.on = on; try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* not kept, still works */ } if (on) { this.wake(); this.play(1); } else void this.ctx?.suspend(); }
  /** Any tap or key lets a sound that was left on start again on a new visit. */
  wake() { if (!this.on) return; try { this.ctx ??= new AudioContext(); if (this.ctx.state === "suspended") void this.ctx.resume(); } catch { this.ctx = null; } }
  play(hours: number) {
    const c = this.ctx; if (!this.on || !c) return;
    const at = Math.max(c.currentTime + .01, this.free); if (at > c.currentTime + .6) return; this.free = at + .06; // many at once play as a run, not as one loud noise
    const o = c.createOscillator(), soft = c.createGain(); o.type = "sine"; o.frequency.value = pitch(hours);
    soft.gain.setValueAtTime(0, at); soft.gain.linearRampToValueAtTime(.13, at + .012); soft.gain.exponentialRampToValueAtTime(.0005, at + .42);
    o.connect(soft).connect(c.destination); o.start(at); o.stop(at + .45);
  }
}
/** A tick in the hand where the browser has one. */
export const buzz = () => { try { navigator.vibrate?.(10); } catch { /* a bonus, never needed */ } };
/** Which gauges the wave reached between two moments. Only on the way out. */
export const reached = (gauges: { hours: number }[], was: number, now: number) => gauges.flatMap((g, i) => (g.hours > was && g.hours <= now ? [i] : []));
