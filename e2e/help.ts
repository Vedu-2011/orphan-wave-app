import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
export const WARNING = "For past waves only. In a real event follow official warnings.";
export const stage = (p: Page) => p.locator(".stage");
export const ready = (p: Page) => expect(stage(p)).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
export const live = (p: Page) => expect(stage(p)).toHaveAttribute("data-live", "true", { timeout: 30_000 });
/** At rest the buttons end inside the screen, and the warning strip has nothing of the page under it. */
export const clear = async (p: Page, why = "") => {
  const o = await p.evaluate(() => { const y = (q: string) => document.querySelector(q)!.getBoundingClientRect(); return { under: y(".act").bottom - innerHeight, over: y(".warning").bottom - y(".stage").top }; });
  expect(o.under, `buttons end on the screen ${why}`).toBeLessThanOrEqual(1); expect(o.over, `the warning covers nothing ${why}`).toBeLessThanOrEqual(1);
};
export const done = async (p: Page) => {
  await expect(stage(p)).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  await p.evaluate(() => scrollTo(0, 0));
  await expect(p.getByText(WARNING)).toBeInViewport({ ratio: 1 }); // all of it, on every result
  await clear(p);
};
type Orphan = { lat: number; lon: number; clay: { waves: unknown[]; pin: unknown; source: unknown; patch: number; lift: number } };
export const globe = (p: Page) => p.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; return { lat: o.lat, lon: o.lon, rings: o.clay.waves.length, lift: o.clay.lift, patch: o.clay.patch, pin: !!o.clay.pin, source: !!o.clay.source }; });
/** Where the ball sits on the screen: middle and radius. The still picture has a tenth of air round it. */
export const ball = (p: Page) => p.locator(".slot img").evaluate((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2.2 }; });
/** The screen spot of a place on the globe as it is turned now, or null when it is out of sight. */
export async function spot(p: Page, lat: number, lon: number) {
  const { x, y, r } = await ball(p), at = await globe(p), R = Math.PI / 180, d = (lon - at.lon) * R, a = lat * R, b = at.lat * R;
  if (Math.sin(b) * Math.sin(a) + Math.cos(b) * Math.cos(a) * Math.cos(d) < 0.25) return null;
  return { x: x + r * Math.cos(a) * Math.sin(d), y: y - r * (Math.cos(b) * Math.sin(a) - Math.sin(b) * Math.cos(a) * Math.cos(d)) };
}
/** Counts what a person can see inside the ball: the pin's red, the light on the places that fit, and any sea blue at all. */
export async function paint(p: Page) {
  const { x, y, r } = await ball(p), { data, info } = await sharp(await p.screenshot({ scale: "css" })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let red = 0, glow = 0, blue = 0, crest = 0;
  for (let v = 0; v < info.height; v++) for (let u = 0; u < info.width; u++) {
    if (Math.hypot(u - x, v - y) > r * 0.82) continue;
    const i = (v * info.width + u) * 3, R = data[i]!, G = data[i + 1]!, B = data[i + 2]!;
    if (R > 190 && G < 110 && B < 90) red++;
    if (R > 170 && G > 110 && R > B + 70) crest++; // the warm edge of the wave: only a few dots of bright sand have it too
    if ((R > 205 && G > 185 && B < 200 && R > B + 28) || (G > 150 && B > 175 && B > R + 45)) glow++; // pale gold and lit blue; bright sand has a little of it, so compare with the light off
    if (B > R + 60 && B > 100) blue++;
  }
  return { red, glow, blue, crest };
}
