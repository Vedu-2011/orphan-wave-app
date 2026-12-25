import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";
import { expect, test, type Page } from "@playwright/test";
import { clear } from "./help";
const WARNING = "For past waves only. In a real event follow official warnings.";
const PAGES = [["/waves", "waves"], ["/misses", "misses"], ["/how", "how"], ["/own", "own"], ["/orphans", "orphans"], ["/privacy", "privacy"]] as const;
const shot = (p: Page, name: string, fullPage = false) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72, fullPage, scale: fullPage ? "css" : "device" }); // a long page at double size is more than a graphics chip can hold

for (const [path, name] of PAGES) test(`${path}: loads clean, fits the screen, keeps the warning, no axe problems`, async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(path); await page.waitForLoadState("networkidle");
  for (const d of await page.locator("summary").all()) await d.click(); // the two long lists start closed
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("nav a[aria-current]")).toHaveCount(["/own", "/orphans", "/privacy"].includes(path) ? 0 : 1); // these three open from other pages, not the menu
  await expect(page.locator(".warning")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Every link and button is at least 24 px tall, unless it sits inside a sentence.
  expect(await page.evaluate(() => [...document.querySelectorAll("a, button")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.height < 24 && !e.closest("p, figcaption"); }).map((e) => e.outerHTML.slice(0, 80)))).toEqual([]);
  await shot(page, name);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 20)); } });
  await expect(page.getByText(WARNING)).toBeInViewport();
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await page.evaluate(() => scrollTo(0, 0));
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = false; })); // the picture shows it as it opens
  await shot(page, `${name}-whole`, true);
  expect(errors).toEqual([]);
});

for (const path of ["/", ...PAGES.map(([p]) => p)]) test(`${path}: by keyboard, the warning strip never covers what you are on`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path); await page.waitForLoadState("networkidle");
  if (path === "/") await expect(page.locator(".stage")).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); scrollTo(0, 0); });
  const covered: string[] = []; let stops = 0;
  for (; stops < 400; stops++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => new Promise<string | null>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const a = document.activeElement!; if (a === document.body) return ok(null);
      a.setAttribute("data-reached", "");
      // The big text box may run under the strip. What counts there is the line the cursor is on, the first one.
      const r = a.getBoundingClientRect(), b = a.tagName === "TEXTAREA" ? new DOMRect(r.left, r.top, r.width, 48) : r, bars = [...document.querySelectorAll(".warning")].map((e) => e.getBoundingClientRect());
      ok(bars.some((w) => b.bottom > w.top + 1 && b.top < w.bottom - 1 && b.right > w.left && b.left < w.right) ? (a.textContent || a.tagName).slice(0, 40) : "");
    }))));
    if (r === null) break;
    if (r) covered.push(`stop ${stops + 1}: ${r}`);
  }
  expect(covered).toEqual([]);
  // Every link, button and box was really reached, down to the last one.
  expect(await page.evaluate(() => [...document.querySelectorAll("a[href], button:not([disabled]), textarea")].filter((e) => e.getClientRects().length && !e.hasAttribute("data-reached")).map((e) => e.outerHTML.slice(0, 80)))).toEqual([]);
  expect(stops).toBeGreaterThan(path === "/waves" ? 163 : 4);
});

test("a page that does not exist says so, with a way back and no axe problems", async ({ page }) => {
  const r = await page.goto("/no-such-page"); expect(r!.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("Page not found");
  await expect(page.getByText(WARNING)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await page.getByRole("link", { name: "Find where a wave started" }).click();
  await expect(page.locator(".stage")).toBeVisible();
});

test("every wave is listed with its miss, and opens on the globe", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/waves");
  await expect(page.locator('tbody a[href*="wave="]')).toHaveCount(163);
  await expect(page.locator("tr", { has: page.locator('a[href="/?wave=1954"]') })).toContainText("Mar 28, 1964"); // the evening of March 27 in Alaska
  await expect(page.getByText("Dates are UTC, as in NOAA’s list, so they can be a day off the local date.")).toBeVisible();
  await page.goto("/misses");
  await expect(page.locator(".misses > li")).toHaveCount(7);
  await page.getByRole("link", { name: "Run this wave" }).first().click();
  await expect(page).toHaveURL(/wave=\d+/);
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  await expect(page.locator(".answer")).toHaveText(/km from the recorded source|Can’t tell/);
  await clear(page);
  await shot(page, "from-misses");
});

test("a wave number that does not exist still gives a working page", async ({ page }) => {
  await page.goto("/?wave=nope");
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  await expect(page.locator(".stage").getByRole("button").first()).toBeEnabled();
});

test("two short touches play once, and nothing else moves by itself", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".stage")).toHaveAttribute("data-live", "true", { timeout: 30_000 });
  await page.waitForTimeout(1000); // the lamp comes on, then the picture hands over to the live globe
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  const view = () => page.evaluate(() => { const o = (window as unknown as { orphan: { lat: number; lon: number } }).orphan; return [o.lat, o.lon]; }), first = await view(), rest = async () => sharp(await page.screenshot({ style: "canvas { visibility: hidden }" })).raw().toBuffer(), before = await rest(); // all but the globe, whose water moves on purpose: see the next test
  await page.waitForTimeout(2000); expect(await view()).toEqual(first); const after = await rest(); expect(after.length).toBe(before.length);
  expect(after.reduce((most, v, i) => Math.max(most, Math.abs(v - before[i])), 0), "largest change in any pixel").toBeLessThanOrEqual(1); // of 255: the browser rounds the soft glow differently as the water behind it redraws
  for (const [path] of [["/"], ...PAGES] as const) {
    if (path !== "/") await page.goto(path);
    const end = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < end; y += 700) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(40);
      // Only the chart may move, when it first comes into view.
      expect(await page.evaluate(() => document.getAnimations().filter((a) => !(a.effect as KeyframeEffect).target?.closest(".seen")).length), `${path} at ${y}`).toBe(0); }
    if (path === "/") await expect(page.locator(".seen")).toHaveAttribute("data-seen", "yes");
    await page.waitForTimeout(900); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100);
    await page.evaluate(() => document.querySelector(".seen")?.scrollIntoView()); await page.waitForTimeout(150);
    expect(await page.evaluate(() => document.getAnimations().length), `${path}, second look`).toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => { const s = getComputedStyle(e); return s.animationIterationCount.includes("infinite") || (s.animationName !== "none" && parseFloat(s.animationDuration) > .8) || s.transitionDuration.split(",").some((d) => parseFloat(d) > .2); }).length), path).toBe(0);
  }
});

test("the water moves only while it can be seen, and never for people who asked for less motion", async ({ page }) => {
  await page.addInitScript(() => { const w = window as unknown as { drawn: number }, p = WebGL2RenderingContext.prototype, d = p.drawElements; w.drawn = 0; p.drawElements = function (...a) { w.drawn++; return d.apply(this, a); }; });
  const drawn = async () => { const n = () => page.evaluate(() => (window as unknown as { drawn: number }).drawn), was = await n(); await page.waitForTimeout(800); return (await n()) - was; };
  const hide = (h: boolean) => page.evaluate((h) => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, h);
  await page.goto("/"); await expect(page.locator(".stage")).toHaveAttribute("data-live", "true", { timeout: 30_000 }); await page.waitForTimeout(1000);
  expect(await drawn(), "in view").toBeGreaterThan(3);
  await page.evaluate(() => scrollTo(0, 3000)); await page.waitForTimeout(300); expect(await drawn(), "scrolled away").toBe(0);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); expect(await drawn(), "back again").toBeGreaterThan(3);
  await hide(true); await page.waitForTimeout(200); expect(await drawn(), "tab hidden").toBe(0);
  await hide(false); await page.waitForTimeout(200); expect(await drawn(), "tab open").toBeGreaterThan(3);
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.waitForTimeout(300); expect(await drawn(), "less motion").toBe(0);
  await page.reload(); await expect(page.locator(".stage")).toHaveAttribute("data-live", "true", { timeout: 30_000 }); await page.waitForTimeout(1000);
  const before = await page.screenshot(); await page.waitForTimeout(1500); expect((await page.screenshot()).equals(before)).toBe(true);
});

test("reduced motion: nothing moves on the first screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.evaluate(() => document.querySelector(".seen")!.scrollIntoView()); await page.waitForTimeout(150);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.locator(".seen .strip").first().evaluate((e) => getComputedStyle(e).clipPath)).toBe("none"); // the whole chart, straight away
});

for (const [width, height] of [[320, 568], [375, 667], [360, 640]] as const) test(`${width} by ${height}: no page runs wide, and the warning covers no button`, async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.setViewportSize({ width, height }); await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path] of PAGES) {
    await page.goto(path); await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => [...document.querySelectorAll("nav a, table, .plot, h1")].filter((e) => e.getBoundingClientRect().right > innerWidth).map((e) => e.outerHTML.slice(0, 60))), path).toEqual([]);
  }
  for (const wave of [2398, 2257, 1770, 2230, 5413]) {
    await page.goto(`/?wave=${wave}`);
    await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await clear(page, `wave ${wave}`);
    await shot(page, `${width}-wave-${wave}`);
  }
});

test("on a touch screen the first tap on a dot reads it and the second opens it", async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough");
  const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 }, baseURL: baseURL! }), page = await ctx.newPage();
  await page.goto("/misses"); await page.waitForLoadState("networkidle");
  const plot = page.locator(".plot.square"); await plot.scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector(".plot.square")!.scrollIntoView({ block: "center" }));
  const b = (await plot.locator(".dot").first().boundingBox())!, tap = () => page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await tap(); await expect(page.locator(".tip")).toContainText("Tap again to run it."); await page.waitForTimeout(300); await expect(page).toHaveURL(/misses/);
  await tap(); await expect(page).toHaveURL(/wave=\d+/);
  await ctx.close();
});

test("hiding a wave drops the old wave's name from the address", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?wave=1762");
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  await expect(page).toHaveURL(/wave=1762/);
  await page.getByRole("button", { name: "Hide one yourself" }).click();
  await expect(page).not.toHaveURL(/wave=/);
});

test("a wave with no sure start opens with its clocks filled in, and runs", async ({ page }) => {
  await page.goto("/orphans");
  await expect(page.locator(".misses > li")).toHaveCount(5);
  await page.getByRole("link", { name: "Run these clocks" }).first().click();
  await expect(page).toHaveURL(/own\?wave=2129/);
  await expect(page.locator("#times")).toHaveValue(/SIMONSTOWN/);
  await expect(page.locator("#answer")).toContainText(/34\.25° S, 18\.25° E/, { timeout: 90_000 });
  await expect(page.locator(".result")).toContainText("I can’t check this against a true answer");
  await page.locator("#times").fill("gauge,latitude,longitude,time"); await expect(page).toHaveURL(/\/own$/); // a reload must not undo your edit
  for (const no of ["nope", "constructor"]) { await page.goto(`/own?wave=${no}`); await page.waitForTimeout(300); await expect(page.locator("#times")).toHaveValue(""); await expect(page.locator(".step")).toHaveText(""); }
});
