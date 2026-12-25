import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ball, done, globe, live, paint, ready, spot, stage, WARNING } from "./help";
const shot = (p: Page, name: string) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72 });
const axe = async (p: Page) => expect((await new AxeBuilder({ page: p as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
const button = (p: Page, name: string | RegExp) => stage(p).getByRole("button", { name });
const REAL = "Watch a real one";

test("one tap finds the 2002 wave in under 10 seconds, counted from page load", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto("/");
  await button(page, REAL).click();
  await done(page);
  const seconds = (Date.now() - start) / 1000;
  console.log(`page load to pin: ${seconds.toFixed(1)} s`);
  await expect(page.locator(".answer")).toHaveText("90 km from the recorded source");
  // The good example is never the only number on screen.
  await expect(page.getByText("I picked Bismarck Sea, 2002 because it went well. My middle miss on 38 real waves is 126 km, and 246 km on the 7 I answered.")).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(900);
  expect((await paint(page)).red).toBeGreaterThan(60); // the pin is really drawn
  expect(await globe(page)).toMatchObject({ rings: 4, pin: true, source: true });
  await shot(page, "found");
  expect(errors).toEqual([]);
  expect(seconds).toBeLessThan(10);
});

test("a tap on the open sea gives an answer within 5 seconds", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page); await page.waitForTimeout(3000);
  const p = (await spot(page, 12, -165))!, start = Date.now();
  await page.mouse.click(p.x, p.y);
  await expect(stage(page)).toHaveAttribute("data-phase", "out");
  await done(page);
  const seconds = (Date.now() - start) / 1000;
  console.log(`tap to answer: ${seconds.toFixed(1)} s`);
  await expect(page.locator(".answer")).toHaveText(/km from where you hid it|Can’t tell/);
  await shot(page, "hidden-moving");
  expect(seconds).toBeLessThan(5);
});

test("first screen: two buttons, the warning, no sideways scroll, no axe problems", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page);
  await expect(page.locator("h1")).toHaveText(/^Hide a tsunami\.I’ll find ?where ?it ?began\.$/);
  await expect(stage(page).getByRole("button")).toHaveCount(2);
  for (const b of await stage(page).getByRole("button").all()) { await expect(b).toBeEnabled(); await expect(b).toBeInViewport({ ratio: 1 }); expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44); }
  await page.waitForTimeout(1900);
  const seen = await paint(page); expect(seen.crest).toBeGreaterThan(60); expect(seen.blue).toBeGreaterThan(5000);
  await expect(page.getByText(WARNING)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await globe(page)).toMatchObject({ pin: false, source: false }); // a wave, and no answer yet
  await axe(page);
  await shot(page, "first");
  await page.getByRole("heading", { name: "Middle miss: 126 km." }).scrollIntoViewIfNeeded();
  await expect(page.locator(".warning")).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-whole.jpg`, type: "jpeg", quality: 72, fullPage: true, scale: "css" }); // at phone sharpness the page is taller than the 16,384 pixels a graphics chip can draw
});

test("hide one: tap land, tap sea, break a clock, fix it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await ready(page); await live(page);
  const tap = async (lat: number, lon: number) => { const p = (await spot(page, lat, lon))!; await page.mouse.click(p.x, p.y); };
  await tap(-25, 134); // Australia
  await expect(page.locator(".note")).toHaveText("That was land, so I hid it in the nearest sea."); await done(page);
  await button(page, "Hide another").click(); await ready(page); await expect(page.locator(".note")).toHaveCount(0);
  await tap(15, 170); // open Pacific
  await done(page);
  await expect(page.locator(".answer")).toHaveText(/km from where you hid it|Can’t tell/);
  const first = (await page.locator(".answer").textContent())!;
  await shot(page, "hidden");
  await button(page, "Break one clock").click();
  await expect(page.getByText(/was set 3 hours wrong/)).toBeVisible({ timeout: 60_000 }); await done(page);
  await expect(page.locator(".key .k-bad")).toHaveCount(1);
  await shot(page, "broken"); await axe(page);
  await button(page, "Fix the clock").click();
  await expect(page.getByText(/was set 3 hours wrong/)).toHaveCount(0); await done(page);
  await expect(button(page, "Break one clock")).toBeVisible();
  await expect(page.locator(".answer")).toHaveText(first); // the same small clock mistakes, so the same answer
});

test("by keyboard alone: pick a spot, get an answer, and the next button has the focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await ready(page); await live(page);
  for (let i = 0; i < 12 && (await page.evaluate(() => document.activeElement?.textContent)) !== "Try it yourself"; i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter"); await expect(button(page, "Pick a spot for me")).toBeFocused();
  await page.keyboard.press("Enter"); await done(page);
  await expect(button(page, "Hide another")).toBeFocused();
  await page.keyboard.press("Enter"); await ready(page);
  await expect(button(page, "Pick a spot for me")).toBeFocused();
});

test("one wave is big, a tap swaps it, and its button runs it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const list = page.locator(".waves button");
  await expect(list).toHaveCount(6); await expect(page.locator(".now p")).toHaveText("Bismarck Sea, 200290 km off");
  await expect(list.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(list.nth(1)).toContainText("Alaska, 1946"); await expect(list.nth(1)).toContainText("312 km off");
  await list.nth(1).click(); await expect(page.locator(".now p")).toHaveText("Alaska, 1946312 km off");
  await expect(list.nth(1)).toHaveAttribute("aria-pressed", "true"); await expect(list.nth(0)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".huge")).toHaveAttribute("src", /wave-1762/);
  await page.getByRole("button", { name: "Run this wave" }).click(); await done(page);
  await expect(page).toHaveURL(/wave=1762/);
  await expect(page.locator(".answer")).toHaveText("312 km from the recorded source");
  await expect(page.getByText("I used this wave to choose the rule")).toBeVisible();
  await expect(page.getByText(/because it went well/)).toHaveCount(0);
  await shot(page, "alaska");
});

test("each of the six runs after a tap, with its button in sight", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const list = page.locator(".waves button"), run = page.getByRole("button", { name: "Run this wave" });
  for (const [i, id] of [2398, 1762, 1902, 5413, 5802, 2257].entries()) {
    const off = (await list.nth(i).innerText()).match(/[\d,]+ km/)![0];
    await list.nth(i).click(); await expect(run).toBeInViewport({ ratio: 1 });
    await run.click(); if (i) await expect(page).toHaveURL(new RegExp(`wave=${id}$`)); await done(page);
    await expect(page.locator(".answer")).toHaveText(`${off} from the recorded source`);
  }
});

test("a tile tapped while the map loads beats the wave in the address", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let go = () => {}; const held = new Promise<void>((f) => { go = f; });
  await page.route("**/depth_05deg*", async (r) => { await held; await r.continue(); });
  await page.goto("/?wave=2257");
  await page.locator(".waves button").nth(1).click(); await page.getByRole("button", { name: "Run this wave" }).click(); go();
  await done(page); await expect(page).toHaveURL(/wave=1762/); await expect(page.locator(".answer")).toHaveText("312 km from the recorded source");
});

test("a land tap while the map loads hides a wave in the nearest sea", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let go = () => {}; const held = new Promise<void>((f) => { go = f; });
  await page.route("**/depth_05deg*", async (r) => { await held; await r.continue(); });
  await page.goto("/?wave=1762"); await page.waitForFunction(() => document.querySelector(".stage")?.getAttribute("data-live") === "true");
  // Australia, on the still globe that is up while the map loads
  const at = await page.evaluate(() => { const c = document.querySelector("canvas")!.getBoundingClientRect(), p = document.querySelector(".slot img")!.getBoundingClientRect(), r = p.width / 2.2, rad = Math.PI / 180, la = -24 * rad, lo = (134 - 168) * rad, l0 = 10 * rad;
    return { x: p.left - c.left + p.width / 2 + r * Math.cos(la) * Math.sin(lo), y: p.top - c.top + p.height / 2 - r * (Math.cos(l0) * Math.sin(la) - Math.sin(l0) * Math.cos(la) * Math.cos(lo)) }; });
  await page.locator("canvas").click({ position: at }); await expect(page.locator(".stage")).toHaveAttribute("data-phase", "working"); go();
  await done(page); await expect(page).not.toHaveURL(/wave=/); await expect(page.locator(".note")).toHaveText("That was land, so I hid it in the nearest sea.");
});

test("Try it yourself waits for a tap, and a tap past the map still gives an answer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await ready(page); await live(page);
  await button(page, "Try it yourself").click(); await expect(page.locator(".say h1")).toContainText("Tap any sea."); await expect(page.locator(".ring")).toBeVisible();
  const at = await page.evaluate(() => { const c = document.querySelector("canvas")!.getBoundingClientRect(), p = document.querySelector(".slot img")!.getBoundingClientRect(); return { x: p.left - c.left + p.width / 2, y: p.top - c.top + p.height / 2, r: p.width / 2.2 }; });
  await page.locator("canvas").click({ position: { x: at.x + at.r * .9, y: at.y + at.r * .9 } }); // beside the globe: nothing happens
  await expect(page.locator(".note")).toHaveCount(0); await expect(page.locator(".stage")).toHaveAttribute("data-phase", "ready");
  await page.locator("canvas").click({ position: { x: at.x, y: at.y - at.r * .985 } }); await done(page);
  await expect(page.locator(".note")).toHaveText("My map stops before the poles, so I hid it in the nearest sea I cover."); await expect(page.locator(".note")).toBeInViewport({ ratio: 1 });
});

test("the wave that fools it says so", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Kuril Islands, 1995/ }).click(); await expect(page.locator(".now p")).toContainText("my big miss here");
  await page.getByRole("button", { name: "Run this wave" }).click(); await done(page);
  await expect(page.locator(".answer")).toHaveText(/^6,\d\d\d km from the recorded source$/);
  await expect(page.getByText(/This one fooled me/)).toBeVisible();
  await shot(page, "fooled");
});

test("a failed download gives a plain message and a second try works", async ({ page }) => {
  let block = true;
  await page.context().route("**/data/tt/**", (r) => (block ? r.abort() : r.continue()));
  await page.goto("/");
  await button(page, REAL).click();
  await expect(page.locator(".note")).toContainText("did not load");
  await expect(page.locator(".note")).toBeInViewport({ ratio: 1 });
  block = false; await button(page, REAL).click(); await done(page);
});

test("\"Can't tell\" is a real answer, with the reason and no pin claim", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await ready(page); await live(page);
  await button(page, "Try it yourself").click();
  for (let i = 0; i < 25; i++) {
    await button(page, "Pick a spot for me").click(); await done(page);
    if ((await stage(page).getAttribute("data-answered")) === "false") break;
    await button(page, "Hide another").click();
  }
  await expect(page.locator(".answer")).toHaveText("Can’t tell");
  await expect(page.locator(".say p").first()).toContainText(/Too many places|disagree by|Fewer than/);
  expect(await globe(page)).toMatchObject({ pin: false, patch: 1 });
  await page.waitForTimeout(400); const lit = (await paint(page)).glow;
  const v = page.viewportSize()!, again = async (on: number) => { await page.evaluate((n) => { (window as unknown as { orphan: { clay: { patch: number } } }).orphan.clay.patch = n; }, on); await page.setViewportSize({ ...v, height: v.height - 1 }); await page.waitForTimeout(150); await page.setViewportSize(v); await page.waitForTimeout(400); };
  await again(0); expect(lit - (await paint(page)).glow, "the light on the places that fit").toBeGreaterThan(100); await again(1);
  await shot(page, "cant-tell");
});

test("dragging turns the globe and does not pick a spot; a second run and going back work", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await button(page, REAL).click(); await done(page);
  await button(page, "Run it again").click(); await done(page);
  await button(page, "Hide one yourself").click(); await ready(page);
  const p = (await spot(page, 10, (await globe(page)).lon))!, before = await globe(page);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 90, p.y, { steps: 5 }); await page.mouse.up();
  await expect(stage(page)).toHaveAttribute("data-phase", "ready");
  expect(Math.abs((await globe(page)).lon - before.lon)).toBeGreaterThan(5);
  await button(page, REAL).click(); await done(page);
  await expect(page.locator(".answer")).toHaveText("90 km from the recorded source");
});

test("a tap on land before the map is in does not get stuck", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let open = () => {}; const gate = new Promise<void>((r) => { open = r; });
  await page.context().route("**/data/**", async (r) => { await gate; await r.continue(); });
  await page.goto("/"); await live(page);
  const p = (await spot(page, -25, 134))!; await page.mouse.click(p.x, p.y);
  await expect(stage(page)).toHaveAttribute("data-phase", "working");
  open();
  await expect(page.locator(".note")).toHaveText("That was land, so I hid it in the nearest sea.", { timeout: 30_000 });
  await done(page);
});

test("a wave tapped far down the page runs at the top, and the page stays there", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page);
  const card = page.getByRole("button", { name: "Run this wave" }); await card.scrollIntoViewIfNeeded(); await page.mouse.wheel(0, 200); await page.waitForTimeout(300);
  await card.click(); await page.waitForTimeout(700);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(2);
  await expect(stage(page)).toHaveAttribute("data-phase", "done", { timeout: 30_000 });
  await expect(page.locator(".answer")).toHaveText("90 km from the recorded source");
});

test("a map that does not load is shown and read out, with a way to try again", async ({ page }) => {
  await page.route(/\/data\//, (r) => r.abort());
  await page.goto("/");
  await expect(stage(page)).toHaveAttribute("data-phase", "error", { timeout: 30_000 });
  await expect(page.locator("h1")).toHaveText("The map did not load.");
  await expect(stage(page).locator(".hush")).toHaveText("The map did not load. Check your connection, then reload the page.");
  await expect(button(page, "Reload")).toBeInViewport({ ratio: 1 });
});

test("a tap inside the magnifier lands on the sea seen through it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await ready(page); await live(page);
  await button(page, REAL).click(); await done(page);
  const source = () => page.evaluate(() => (window as unknown as { orphan: { clay: { source: { lat: number; lon: number } } } }).orphan.clay.source);
  const old = await source(), glass = page.locator(".lens"); await expect(glass).toBeVisible();
  const g = (await glass.boundingBox())!;
  await page.mouse.click(g.x + g.width * .5, g.y + g.height * .15);
  await expect(page.getByText(/from where you hid it|Can’t tell/).first()).toBeVisible({ timeout: 60_000 }); await done(page);
  const now = await source(), gap = Math.hypot(now.lat - old.lat, now.lon - old.lon) * 111;
  // The same tap on the bare globe would land this far away. The magnifier is up to 9 times closer.
  const bare = Math.asin(Math.min(1, g.height * .35 / (await ball(page)).r)) * 6371;
  console.log(`through the magnifier: ${gap.toFixed(0)} km, bare globe: ${bare.toFixed(0)} km`);
  expect(gap).toBeGreaterThan(5); expect(gap).toBeLessThan(bare / 3);
});
