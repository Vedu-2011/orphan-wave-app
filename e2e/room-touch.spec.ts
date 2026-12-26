import { expect, test, type Page } from "@playwright/test";
import { ball, clear, done, live, ready, stage } from "./help";
/** Words and the globe never touch, for the controls you can pull: time, one gauge's clock, and the game. Same rule and numbers as room.spec.ts, and sliders count too. */
const SIZES: [number, number][] = [...[1024, 1180, 1280, 1366, 1440, 1536, 1680, 1811, 1920, 2560].flatMap((w) => [640, 800, 1004, 1200].map((h): [number, number] => [w, h])), [320, 568], [375, 667], [390, 844], [430, 932], [768, 1024]];
type Orphan = { lat: number; lon: number; clay: { beads: { lat: number; lon: number }[] } };

async function sizes(p: Page, state: string) {
  for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => new Promise((ok) => { scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(ok)); }));
    const { x, y, r } = await ball(p), why = `${state} at ${w} by ${h}`, slim = w < 900;
    const o = await p.evaluate(({ x, y, r }) => {
      const all: { what: string; gap: number; right: number; left: number }[] = [], root = document.querySelector(".stage")!, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const put = (what: string, b: DOMRect) => { if (b.width > 1 && b.height > 1) all.push({ what: what.trim().slice(0, 40), left: b.left, right: innerWidth - b.right, gap: Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)) - r }); };
      for (let n = walk.nextNode(); n; n = walk.nextNode()) { const el = n.parentElement!; if (!n.textContent!.trim() || el.closest(".hush") || getComputedStyle(el).visibility === "hidden") continue; const line = document.createRange(); line.selectNodeContents(n); for (const b of line.getClientRects()) put(n.textContent!, b); }
      root.querySelectorAll("button, a, nav, .note, input").forEach((e) => put(e.textContent || e.getAttribute("aria-label") || e.tagName, e.getBoundingClientRect()));
      const low = [...root.querySelectorAll(".time, .time input, .time button")].map((e) => innerHeight - e.getBoundingClientRect().bottom);
      return { near: all.sort((a, b) => a.gap - b.gap)[0]!, side: Math.min(...all.map((a) => Math.min(a.left, a.right))), low: Math.min(...low), sliders: root.querySelectorAll("input[type=range]").length };
    }, { x, y, r });
    expect(o.sliders, `${why}: there is a slider to measure`).toBeGreaterThan(0);
    expect.soft(o.near.gap, `${why}: "${o.near.what}" and the ball`).toBeGreaterThanOrEqual(slim ? 4 : 16);
    expect.soft(o.side, `${why}: nothing runs off the side`).toBeGreaterThanOrEqual(0); expect.soft(o.low, `${why}: the slider is on the screen`).toBeGreaterThanOrEqual(-1);
    const glass = await p.locator(".lens").evaluate((e) => { const b = e.getBoundingClientRect(); return getComputedStyle(e).visibility === "hidden" || !b.width ? null : { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; });
    if (glass) expect.soft(Math.hypot(glass.x - x, glass.y - y) + glass.r, `${why}: the magnifier stays on the ball`).toBeLessThanOrEqual(r + 3);
    await clear(p, why);
  }
}
test.describe("room round the globe, with a hand on it", () => {
  test.skip(({ viewport }) => viewport?.width !== 1440, "sets its own sizes, so one run is enough"); test.setTimeout(180_000);
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));
  test("time pulled back", async ({ page }) => {
    await page.goto("/?wave=2398"); await done(page); await live(page); const s = stage(page).getByRole("slider").first();
    await s.fill("1000"); await sizes(page, "time at the end"); await s.fill("400"); await sizes(page, "time in the middle");
  });
  test("moving one gauge's clock", async ({ page }) => {
    await page.goto("/?wave=2398"); await done(page); await live(page); await stage(page).getByRole("button", { name: "Move one gauge’s clock" }).click();
    const s = stage(page).locator("input[type=range]").first(); await sizes(page, "a clock in hand"); await s.focus(); for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowRight"); await page.waitForTimeout(1500); await sizes(page, "a clock pulled late");
  });
  test("the game: guessing and both answers", async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => .5; }); await page.goto("/"); await ready(page); await live(page); await page.locator(".versus").getByRole("button").click(); const seen = new Set<string>();
    for (let i = 0; i < 24 && seen.size < 2; i++) {
      await page.setViewportSize({ width: 1440, height: 900 }); await expect(stage(page)).toHaveAttribute("data-phase", "guess", { timeout: 30_000 }); if (!i) await sizes(page, "guessing");
      await page.setViewportSize({ width: 1440, height: 900 }); await page.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lat = 0; o.lon = -150; }); await page.locator("canvas[role=img]").focus(); await page.keyboard.press("Enter"); if (!i) { await sizes(page, "a pin that can still move"); await page.setViewportSize({ width: 1440, height: 900 }); } await stage(page).getByRole("button", { name: "This is my guess" }).click(); await done(page);
      const kind = (await stage(page).getAttribute("data-answered")) === "true" ? "both distances" : "Can't tell"; if (!seen.has(kind)) { seen.add(kind); await page.waitForTimeout(500); await sizes(page, `the game, ${kind}`); }
      if (seen.size < 2) await stage(page).getByRole("button", { name: "Next wave" }).click();
    }
    expect(seen.size).toBe(2);
  });
});
