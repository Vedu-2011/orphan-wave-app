import { chromium, expect, test, type Page } from "@playwright/test";
import { ball, clear, done, live, ready, stage } from "./help";
/**
 * Words and the globe never touch. Every line of text, button and label on the first screen is measured
 * against the circle of the ball, in every state, at every window size people use. The red message is the one exception:
 * it sits at the top right of the globe on purpose.
 */
const WIDE = [1024, 1180, 1280, 1366, 1440, 1536, 1680, 1811, 1920, 2560], TALL = [640, 800, 1004, 1200];
const SLIM: [number, number][] = [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024]];
const SIZES: [number, number][] = [...WIDE.flatMap((w) => TALL.map((h): [number, number] => [w, h])), ...SLIM];
type Orphan = { lat: number; lon: number };

/** The space between the ball and the nearest words, and between the ball and the window. Below 0 they touch. */
async function room(p: Page, state: string, w: number, h: number) {
  const { x, y, r } = await ball(p);
  const near = await p.evaluate(({ x, y, r }) => {
    const all: { what: string; gap: number }[] = [], root = document.querySelector(".stage")!, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const put = (what: string, b: DOMRect) => { if (b.width > 1 && b.height > 1) all.push({ what: what.trim().slice(0, 40), gap: Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)) - r }); };
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement!; if (!n.textContent!.trim() || el.closest(".hush, .note") || getComputedStyle(el).visibility === "hidden") continue;
      const line = document.createRange(); line.selectNodeContents(n); for (const b of line.getClientRects()) put(n.textContent!, b);
    }
    root.querySelectorAll("button, a, nav").forEach((e) => put(e.textContent!, e.getBoundingClientRect()));
    return all.sort((a, b) => a.gap - b.gap)[0]!;
  }, { x, y, r });
  const strip = await p.locator(".warning").evaluate((e) => (getComputedStyle(e).position === "fixed" || getComputedStyle(e).position === "sticky" ? e.getBoundingClientRect().bottom : 0));
  const why = `${state} at ${w} by ${h}`, slim = w < 900;
  expect.soft(near.gap, `${why}: "${near.what}" and the ball`).toBeGreaterThanOrEqual(slim ? 4 : 16);
  expect.soft(Math.min(x - r, w - x - r, y - r - strip, h - y - r), `${why}: the whole ball is in the window`).toBeGreaterThanOrEqual(slim ? 8 : 16);
  const glass = await p.locator(".lens").evaluate((e) => { const b = e.getBoundingClientRect(); return getComputedStyle(e).visibility === "hidden" || !b.width ? null : { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; });
  if (glass) expect.soft(Math.hypot(glass.x - x, glass.y - y) + glass.r, `${why}: the magnifier stays on the ball`).toBeLessThanOrEqual(r + 3);
  if (process.env.ROOM) console.log(why, Math.round(near.gap), near.what, "| ball", Math.round(r * 2));
}
async function sizes(p: Page, state: string, list = SIZES) {
  const was = p.viewportSize()!;
  for (const [w, h] of list) { await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => new Promise((ok) => { scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(ok)); })); await room(p, state, w, h); if (!/^going|^running/.test(state)) await clear(p, `${state} at ${w} by ${h}`); }
  await p.setViewportSize(was);
}
const press = (p: Page, name: string | RegExp) => stage(p).getByRole("button", { name }).click();
/** Turns the globe to a place and hides a wave there. */
const hide = async (p: Page, lat: number, lon: number) => {
  await p.evaluate(([a, b]) => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lat = a!; o.lon = b!; }, [lat, lon]);
  const v = p.viewportSize()!; await p.setViewportSize({ ...v, height: v.height - 1 }); await p.waitForTimeout(80); await p.setViewportSize(v); await p.waitForTimeout(80);
  const b = await ball(p); await p.mouse.click(b.x, b.y); await done(p);
};
test.describe("room round the globe", () => {
  test.skip(({ viewport }) => viewport?.width !== 1440, "sets its own sizes, so one run is enough"); test.setTimeout(180_000);
  test("opening, a note, a pin, a broken clock, Can't tell", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page);
    await sizes(page, "opening");
    await page.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lat = -25; o.lon = 134; }); await page.setViewportSize({ width: 1440, height: 899 }); await page.waitForTimeout(100);
    { const b = await ball(page); await page.mouse.click(b.x, b.y); } await expect(page.locator(".note")).toBeVisible(); await done(page); await sizes(page, "a note");
    const seen = new Set<string>();
    for (const at of [[-50, -80] , [-30, -120], [-45, -110], [56, 3], [35, 18], [-62, -170], [38, 17], [58, 2]] as const) {
      await page.setViewportSize({ width: 1440, height: 900 }); await hide(page, at[0], at[1]);
      for (const go of ["", "Break one clock"]) {
        if (go) { await press(page, go); await expect(page.getByText(/was set 3 hours wrong/)).toBeVisible({ timeout: 60_000 }); await done(page); }
        const kind = `${await stage(page).getAttribute("data-answered") === "true" ? "a pin" : "Can't tell"}${go ? ", broken clock" : ""}`;
        if (!seen.has(kind)) { seen.add(kind); await sizes(page, kind); }
      }
      if (seen.size === 4) break;
    }
    expect([...seen].sort()).toEqual(["Can't tell", "Can't tell, broken clock", "a pin", "a pin, broken clock"]);
  });
  test("a real wave, the one that fooled it, and one it could not place", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [id, state] of [[2398, "a real wave"], [2257, "fooled"], [1444, "missed by a lot"]] as const) { await page.goto(`/?wave=${id}`); await done(page); await live(page); await sizes(page, state); }
  });
  test("while the wave goes out and runs back", async ({ page }) => {
    await page.goto("/"); await ready(page); await live(page);
    const some: [number, number][] = [[1024, 640], [1440, 900], [1811, 1004], [2560, 1200], [375, 667], [768, 1024]];
    for (const [phase, state] of [["out", "going out"], ["back", "running back"]] as const) for (const size of some) {
      await page.setViewportSize({ width: size[0], height: size[1] }); await page.goto("/"); await ready(page); await live(page);
      await press(page, "Try it yourself"); await page.waitForTimeout(700); await press(page, "Pick a spot for me"); await page.waitForSelector(`.stage[data-phase="${phase}"]`, { timeout: 30_000 }); await room(page, state, size[0], size[1]);
    }
  });
  test("a map that does not load", async ({ page }) => {
    await page.context().route("**/data/**", (r) => r.abort()); await page.goto("/"); await expect(stage(page)).toHaveAttribute("data-phase", "error"); await sizes(page, "no map");
  });
  test("a computer with no graphics chip", async ({ baseURL }) => {
    const b = await chromium.launch({ args: ["--mute-audio", "--disable-gpu", "--disable-3d-apis"] }), page = await b.newPage({ baseURL, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const some = SIZES.filter(([w, h]) => w < 900 || [1024, 1440, 1811, 2560].includes(w) && h !== 800);
    await page.goto("/"); await ready(page); await live(page); await sizes(page, "no WebGL, opening", some);
    await hide(page, 35, 18); await sizes(page, "no WebGL, an answer", some); await b.close();
  });
});
