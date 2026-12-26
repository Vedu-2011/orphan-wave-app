import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { bag } from "../src/components/game";
import { ball, clear, done, live, ready, spot, stage } from "./help";
/** Beat the app: a real wave with no name, your pin, then both distances. */
type Orphan = { lat: number; lon: number; clay: { pin: unknown; source: unknown; guess?: { lat: number; lon: number }; beads: { lit: number }[] } };
const orphan = (p: Page) => p.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; return { lat: o.lat, lon: o.lon, pin: !!o.clay.pin, source: !!o.clay.source, guess: o.clay.guess, lit: o.clay.beads.filter((b) => b.lit > .9).length, all: o.clay.beads.length }; });
const shot = (p: Page, name: string) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72 });
const lock = (p: Page) => stage(p).getByRole("button", { name: "This is my guess" }).click();
const guess = (p: Page) => expect(stage(p)).toHaveAttribute("data-phase", "guess", { timeout: 30_000 });
/** Turns the globe so that a place is in the middle, and taps it. */
const tapAt = async (p: Page, lat: number, lon: number) => { await p.evaluate(([a, b]) => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lat = a!; o.lon = b!; }, [lat, lon]); const s = stage(p).getByRole("slider", { name: "Replay the gauges" }), v = await s.inputValue(); await s.fill(v === "0" ? "1" : String(+v - 1)); await s.fill(v); /* the globe is only drawn again when something moves */ await p.waitForTimeout(150); const b = await ball(p); await p.mouse.click(b.x, b.y); };
/** Always the same waves: with this, the first is Kermadec Islands 2011 or whatever the shuffle gives for a fixed number. */
const fixed = (p: Page, n: number) => p.addInitScript((x) => { Math.random = () => x; }, n);

test("gauges light one by one, nothing gives the wave away, and the guess brings both distances", async ({ page }) => {
  await fixed(page, .5); await page.goto("/"); await ready(page); await live(page);
  await page.locator(".versus").getByRole("button", { name: "Beat the app" }).click(); await guess(page); await page.waitForTimeout(1200);
  const a = await orphan(page); expect(a.lit).toBeLessThan(a.all); await page.waitForTimeout(5800); const b = await orphan(page); expect(b.lit).toBe(b.all); expect(b.lit).toBeGreaterThan(a.lit);
  expect(b).toMatchObject({ pin: false, source: false }); expect(page.url()).not.toContain("wave="); await clear(page, "guessing"); await shot(page, "guess");
  const told = await stage(page).evaluate((e) => e.outerHTML.replace(/ (width|height)="\d+"/g, "")); /* a canvas can be 1920 dots wide */ expect(told).not.toMatch(/\b(19|20)\d\d\b/); expect(told).not.toContain("recorded source");
  await tapAt(page, 0, 160); await tapAt(page, 0, 180); /* it can be moved */ await guess(page); expect(await orphan(page)).toMatchObject({ pin: false, source: false }); await lock(page); await done(page); const o = await orphan(page); expect(o).toMatchObject({ source: true }); expect(Math.abs(o.guess!.lat)).toBeLessThan(1.5);
  await expect(page.locator(".duel .both")).toContainText(/km you/); await expect(page.locator(".duel")).toContainText(/recorded source of .*, (19|20)\d\d/); await page.waitForTimeout(2200); await shot(page, "duel");
  await stage(page).getByRole("button", { name: "Next wave" }).click(); await guess(page); expect(await orphan(page)).toMatchObject({ source: false, pin: false, guess: undefined });
});
test("the replay slider moves the lights both ways, a tap on land keeps the round, and leaving brings the first screen back", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page); await page.locator(".versus").getByRole("button", { name: "Beat the app" }).click(); await guess(page);
  const s = stage(page).getByRole("slider", { name: "Replay the gauges" }); await s.focus(); await page.keyboard.press("End"); await page.waitForTimeout(100); await s.fill("1000"); expect((await orphan(page)).lit).toBe((await orphan(page)).all); await s.fill("0"); await page.waitForTimeout(300); expect((await orphan(page)).lit).toBe(0);
  await s.fill("500"); await page.waitForTimeout(900); const n = (await orphan(page)).lit; expect(n).toBeGreaterThan(0); expect(n).toBeLessThan((await orphan(page)).all); // it stays where the hand left it
  await tapAt(page, -25, 134); await expect(page.locator(".note")).toHaveText("That spot is land. Tap the sea."); await guess(page);
  await stage(page).getByRole("button", { name: "Leave the game" }).click(); await ready(page); await page.waitForTimeout(3000); await ready(page); expect((await orphan(page)).pin).toBe(false);
});
test("by keyboard and with less motion: the lights are on at once, Enter puts the pin in", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/?wave=2398"); await done(page); await stage(page).getByRole("button", { name: "Beat the app" }).focus(); await page.keyboard.press("Enter"); await guess(page);
  const a = await orphan(page); expect(a.lit).toBe(a.all); await page.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lat = 0; o.lon = -150; });
  await page.locator("canvas[role=img]").focus(); await page.keyboard.press("Enter"); await guess(page); await page.keyboard.press("Tab"); await stage(page).getByRole("button", { name: "This is my guess" }).focus(); await page.keyboard.press("Enter"); await done(page); await expect(page.locator(".duel")).toBeVisible();
});
test("your pin is never under the magnifier, however far off you were", async ({ page }) => {
  await fixed(page, .5); await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page); await page.locator(".versus").getByRole("button").click(); let open = 0;
  for (let round = 0; round < 4; round++) {
    await guess(page); let lat = 0, lon = 0; const first = await page.evaluate(() => (window as unknown as { orphan: { clay: { beads: { lat: number; lon: number }[] } } }).orphan.clay.beads[0]!);
    for (const [up, side] of [[0, 28], [0, -28], [-20, 25], [20, -25], [20, 25], [-25, 0]] as const) { // well away from the first gauge, wherever there is sea
      lat = Math.max(-55, Math.min(55, first.lat + up)); lon = ((first.lon + side + 540) % 360) - 180; await tapAt(page, lat, lon); await page.waitForTimeout(250); if (await stage(page).getByRole("button", { name: "This is my guess" }).isVisible()) break;
    }
    await lock(page); await done(page); await page.waitForTimeout(700);
    const glass = page.locator(".lens"), far = +(await page.locator(".duel .both b").first().innerText()).replace(/\D/g, ""), pin = await spot(page, lat, lon);
    if (far > 2300 && pin && await glass.isVisible()) { // too far to be seen inside it
      const g = (await glass.boundingBox())!; open++; expect(Math.hypot(pin.x - g.x - g.width / 2, pin.y - g.y - g.height / 2), `your pin at ${lat}, ${lon} is outside it`).toBeGreaterThan(g.width / 2);
    }
    await stage(page).getByRole("button", { name: "Next wave" }).click();
  }
  expect(open).toBeGreaterThan(0);
});
test("a wave the app cannot tell: the point is yours only if you were closer than its best spot", async ({ page }) => {
  test.slow(); await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page); await page.locator(".versus").getByRole("button").click(); const seen = new Set<string>();
  for (let i = 0; i < 24 && seen.size < 2; i++) {
    await guess(page); const to = seen.has("none") ? [-20, -175] : [0, -150]; await tapAt(page, to[0]!, to[1]!); await lock(page); await done(page); const g = (await orphan(page)).guess!; expect(Math.abs(g.lat - to[0]!) + Math.abs(g.lon - to[1]!)).toBeLessThan(3);
    if ((await stage(page).getAttribute("data-answered")) === "false") {
      const [you, app] = (await page.locator(".duel .both b").allInnerTexts()).map((x) => +x.replace(/\D/g, "")), mine = you! < app!; seen.add(mine ? "you" : "none"); await expect(page.locator(".duel .both")).toContainText("its best spot");
      await expect(page.locator(".duel .answer")).toHaveText(mine ? "You were closer." : "The app can’t tell."); await expect(page.locator(".duel")).toContainText(mine ? "The app can’t tell, so the point is yours." : "Nobody gets the point."); if (!mine) await shot(page, "duel-unsure");
    }
    await stage(page).getByRole("button", { name: "Next wave" }).click();
  }
  expect(seen.size).toBeGreaterThan(0);
});
test("maps that do not load never cost you the round: your pin stays, and pressing again goes on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page); await page.context().route(/\/data\/(?!events|settings).*/, (r) => r.abort());
  await page.locator(".versus").getByRole("button").click(); await guess(page); await page.waitForTimeout(500); await tapAt(page, 0, -150); await lock(page);
  await expect(page.locator(".note")).toContainText("did not load").catch(() => {}); const lost = await page.locator(".note").isVisible(); test.skip(!lost, "the maps of this round were here already");
  await guess(page); expect((await orphan(page)).guess).toBeTruthy(); await page.context().unroute(/\/data\/(?!events|settings).*/); await lock(page); await done(page); await expect(page.locator(".duel")).toBeVisible();
});
test("a second finger never spends your guess, and the button further down does not start over in the middle of a round", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page); await page.locator(".versus").getByRole("button").click(); await guess(page); await page.waitForTimeout(200);
  const beads = () => page.evaluate(() => JSON.stringify((window as unknown as { orphan: Orphan }).orphan.clay.beads)), was = await beads(); await page.locator(".versus").getByRole("button").click(); await page.waitForTimeout(400); expect(await beads()).toBe(was); await guess(page);
  const b = await ball(page), fire = (type: string, id: number, dx: number) => page.locator("canvas[role=img]").dispatchEvent(type, { pointerId: id, isPrimary: id === 1, pointerType: "touch", buttons: type === "pointerup" ? 0 : 1, clientX: b.x + dx, clientY: b.y, bubbles: true });
  await fire("pointerdown", 1, 0); await fire("pointerdown", 2, 40); await fire("pointerup", 2, 40); await page.waitForTimeout(300); await guess(page); expect((await orphan(page)).guess).toBeUndefined();
});
test("maps of a wave you left that fail late do not touch the round you are in", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page); const held: Route[] = []; let holding = true;
  await page.context().route(/\/data\/tt\//, (r) => { if (holding) held.push(r); else void r.continue(); });
  await page.locator(".versus").getByRole("button").click(); await guess(page); await expect.poll(() => held.length).toBeGreaterThan(0); await stage(page).getByRole("button", { name: "Leave the game" }).click(); await ready(page);
  holding = false; await page.locator(".versus").getByRole("button").click(); await guess(page); await tapAt(page, 0, -150); await lock(page); await done(page); const tally = await page.locator(".duel").innerText();
  await Promise.all(held.map((r) => r.abort())); await page.waitForTimeout(1500); await done(page); expect(await page.locator(".duel").innerText()).toBe(tally); await expect(page.locator(".note")).toBeHidden();
});
test("a guess on the far side does not pull the globe back once the answer is in sight", async ({ page }) => {
  await fixed(page, .5); await page.goto("/"); await ready(page); await live(page); await page.locator(".versus").getByRole("button").click(); await guess(page); await tapAt(page, 0, -110); /* the wave is near Madeira */ await lock(page);
  await expect(stage(page)).toHaveAttribute("data-phase", "back", { timeout: 30_000 }); const at = await page.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lon += 9; return o.lon; });
  await done(page); await page.waitForTimeout(1200); const o = await orphan(page); expect(await spot(page, o.guess!.lat, o.guess!.lon), "the guess is out of sight").toBeNull(); expect(o.lon).toBeCloseTo(at, 3);
});
test("a late reply about a wave you left is never taken for the wave you hid near it", async ({ page }) => {
  const id = bag(() => .5)[0]!, from = (JSON.parse(readFileSync("public/data/events.json", "utf8")) as { id: number; source: { lat: number; lon: number } }[]).find((e) => e.id === id)!.source;
  await fixed(page, .5); await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { const heard: string[] = [], W = Worker; Object.assign(window, { heard, Worker: class extends W { constructor(...a: ConstructorParameters<typeof Worker>) { super(...a); this.addEventListener("message", (e) => { if (e.data?.type) heard.push(e.data.type); }); } } }); });
  const heard = (type: string) => page.evaluate((t) => (window as unknown as { heard: string[] }).heard.filter((x) => x === t).length, type), source = () => page.evaluate(() => (window as unknown as { orphan: { clay: { source: { lat: number; lon: number } } } }).orphan.clay.source);
  await page.goto("/"); await ready(page); await live(page); const held: Route[] = []; let hold = true; await page.context().route(/\/data\/tt\//, (r) => { if (hold) held.push(r); else void r.continue(); });
  await page.locator(".versus").getByRole("button").click(); await guess(page); await expect.poll(() => held.length).toBeGreaterThan(0); await stage(page).getByRole("button", { name: "Leave the game" }).click(); await ready(page);
  await page.evaluate(([a, b]) => { const o = (window as unknown as { orphan: Orphan }).orphan; o.lat = a!; o.lon = b!; }, [from.lat + 1, from.lon]); await page.locator("canvas[role=img]").focus(); await page.keyboard.press("Enter"); await done(page);
  const mine = await source(), told = await heard("hide-out"); expect(Math.hypot(mine.lat - from.lat, mine.lon - from.lon), "near enough to be mixed up").toBeLessThan(1.8); expect(mine).not.toEqual(from);
  hold = false; await Promise.all(held.map((r) => r.continue())); await expect.poll(() => heard("event-solved"), { timeout: 30_000 }).toBe(1); expect(await heard("hide-out")).toBe(told + 1);
  expect(await source()).toEqual(mine);
});
