import { expect, test, type Page } from "@playwright/test";
import { ball, clear, done, live, ready, spot, stage } from "./help";
/** What the globe does under a hand: the press, the weight, the time slider, the notes, the clocks and the game. */
type Orphan = { lat: number; lon: number; press: { deep: number; down: boolean; splash: number } | null; clay: { source: { lat: number; lon: number } | null } };
const orphan = (p: Page) => p.evaluate(() => { const o = (window as unknown as { orphan: Orphan }).orphan; return { lat: o.lat, lon: o.lon, press: o.press && { ...o.press }, source: o.clay.source }; });
const open = async (p: Page) => { await p.goto("/"); await ready(p); await live(p); };

test("the sea dips under a press, and the wave leaves from there on letting go", async ({ page }) => {
  await open(page); const p = (await spot(page, 12, 172))!;
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(350);
  expect((await orphan(page)).press).toMatchObject({ down: true }); expect((await orphan(page)).press!.deep).toBeGreaterThan(.9);
  await expect(stage(page)).toHaveAttribute("data-phase", "ready"); // holding on is not a tap yet
  await page.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-press.jpg`, type: "jpeg", quality: 72 });
  await page.mouse.up(); expect((await orphan(page)).press!.splash).toBeLessThan(1);
  await done(page); const o = await orphan(page); expect(o.press).toBeNull();
  expect(Math.hypot(o.source!.lat - 12, o.source!.lon - 172)).toBeLessThan(1);
});
test("land does not dip, and a press that turns into a drag drops no wave", async ({ page }) => {
  await open(page); const land = (await spot(page, -25, 134))!;
  await page.mouse.move(land.x, land.y); await page.mouse.down(); await page.waitForTimeout(100); expect((await orphan(page)).press).toBeNull();
  await page.mouse.move(land.x + 40, land.y, { steps: 4 }); await page.waitForTimeout(250); await page.mouse.up(); await page.waitForTimeout(1500); // turned into a drag: a tap here would hide a wave in the nearest sea. Held still first, so nothing glides: a press that stops a glide drops no wave
  const p = (await spot(page, 12, 172))!; await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(100); expect((await orphan(page)).press).not.toBeNull();
  await page.mouse.move(p.x + 60, p.y, { steps: 6 }); await page.waitForTimeout(700); expect((await orphan(page)).press).toBeNull(); await page.mouse.up();
  await page.waitForTimeout(300); await expect(stage(page)).toHaveAttribute("data-phase", "ready");
});
test("with less motion the dip is there at once and nothing splashes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await open(page); const p = (await spot(page, 12, 172))!;
  await page.mouse.move(p.x, p.y); await page.mouse.down(); expect((await orphan(page)).press!.deep).toBe(1); await page.mouse.up(); expect((await orphan(page)).press).toBeNull(); await done(page);
});

const fling = async (p: Page) => { const b = (await p.locator("canvas[role=img]").boundingBox())!, q = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; await p.mouse.move(q.x, q.y); await p.mouse.down(); for (let i = 1; i <= 6; i++) { await p.mouse.move(q.x - i * 12, q.y); await p.waitForTimeout(12); } await p.mouse.up(); return q; };
test("a flung globe glides to a stop, never turns by itself, and a finger that stops it drops no wave", async ({ page }) => {
  await open(page); const rest = await orphan(page); await page.waitForTimeout(900); expect(await orphan(page)).toEqual(rest);
  const q = await fling(page), a = (await orphan(page)).lon; await page.waitForTimeout(250); const b = (await orphan(page)).lon; expect(b - a).toBeGreaterThan(2);
  await page.waitForTimeout(3000); const c = (await orphan(page)).lon; expect(c).toBeGreaterThan(b); await page.waitForTimeout(400); expect((await orphan(page)).lon).toBe(c);
  await expect(stage(page)).toHaveAttribute("data-phase", "ready");
  await fling(page); await page.mouse.move(q.x, q.y); await page.mouse.down(); const d = (await orphan(page)).lon; await page.waitForTimeout(150); expect((await orphan(page)).lon).toBe(d); await page.mouse.up();
  await page.waitForTimeout(300); await expect(stage(page)).toHaveAttribute("data-phase", "ready");
});
test("a hand that stops before letting go leaves the globe there; with less motion it never glides", async ({ page }) => {
  await open(page); const q = (await spot(page, 12, 172))!;
  await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x - 80, q.y, { steps: 6 }); await page.waitForTimeout(250); const a = (await orphan(page)).lon; await page.mouse.up(); await page.waitForTimeout(300); expect((await orphan(page)).lon).toBe(a);
  await page.emulateMedia({ reducedMotion: "reduce" }); await fling(page); const b = (await orphan(page)).lon; await page.waitForTimeout(300); expect((await orphan(page)).lon).toBe(b);
});
test("by keyboard: arrows turn the globe and Enter drops a wave in the middle", async ({ page }) => {
  await open(page); for (let i = 0; i < 12 && (await page.evaluate(() => document.activeElement?.tagName)) !== "CANVAS"; i++) await page.keyboard.press("Tab");
  await expect(page.locator(".aim")).toBeVisible(); const a = await orphan(page);
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(1500); await page.keyboard.press("ArrowUp"); await page.waitForTimeout(1500); const b = await orphan(page); expect(b.lon - a.lon).toBeGreaterThan(5); expect(b.lat - a.lat).toBeGreaterThan(5);
  await page.keyboard.press("Enter"); await done(page); const o = await orphan(page), off = ((o.source!.lon - b.lon + 540) % 360) - 180; expect(Math.hypot(o.source!.lat - b.lat, off)).toBeLessThan(1.5);
});

const beads = (p: Page) => p.evaluate(() => (window as unknown as { orphan: { clay: { beads: { lit: number }[] } } }).orphan.clay.beads.map((b) => b.lit));
const slider = (p: Page) => stage(p).getByRole("slider");
test("one slider pulls the wave out and back in, and the gauges light and go dark with it", async ({ page }) => {
  await page.goto("/?wave=2398"); await done(page); await live(page); await page.waitForTimeout(2200); const rest = await page.evaluate(() => JSON.stringify((window as unknown as { orphan: { clay: unknown } }).orphan.clay));
  const b = (await slider(page).boundingBox())!, y = b.y + b.height / 2, at = (k: number) => b.x + 14 + (b.width - 28) * k; expect(b.height).toBeGreaterThanOrEqual(44);
  await page.mouse.move(at(0), y); await page.mouse.down(); let was = 0;
  for (const k of [.3, .6, 1]) { await page.mouse.move(at(k), y, { steps: 5 }); await page.waitForTimeout(500); const n = (await beads(page)).reduce((a, x) => a + x, 0); expect(n).toBeGreaterThan(was); was = n; if (k === .6) await page.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-time.jpg`, type: "jpeg", quality: 72 }); }
  expect(Math.min(...await beads(page))).toBeGreaterThan(.9); await expect(page.locator(".time output")).toHaveText(/\d+ h \d+ min/); await expect(slider(page)).toHaveAttribute("aria-valuetext", /after the wave began/);
  await page.mouse.move(at(.1), y, { steps: 6 }); await page.waitForTimeout(500); expect((await beads(page)).reduce((a, x) => a + x, 0)).toBeLessThan(was / 2);
  await page.mouse.move(at(0) - 9, y, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(500);
  expect(await page.evaluate(() => JSON.stringify((window as unknown as { orphan: { clay: unknown } }).orphan.clay))).toBe(rest); await expect(page.getByText("90 km", { exact: true }).first()).toBeVisible();
});
test("the time slider works by arrow keys, and with less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/?wave=2398"); await done(page); await slider(page).focus(); for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
  await expect(slider(page)).toHaveValue("500"); const n = (await beads(page)).filter((x) => x > .5).length; expect(n).toBeGreaterThan(0); await page.keyboard.press("Home"); await expect(page.locator(".time output")).toHaveText("Pull the wave"); await expect(slider(page)).toHaveValue("0");
});

/** Stands in for the browser's sound maker and its buzzer, and counts. Nothing is ever played. */
const deaf = (p: Page) => p.addInitScript(() => {
  const w = window as unknown as { notes: number[]; made: number; buzzes: number }; w.notes = []; w.made = 0; w.buzzes = 0; const knob = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  class Fake { state = "running"; destination = {}; constructor() { w.made++; } get currentTime() { return performance.now() / 1000; } async resume() {} async suspend() {} createGain() { return { gain: knob(), connect: (x: unknown) => x }; } createOscillator() { const f = knob(); return { type: "", frequency: f, connect: (x: unknown) => x, start: () => { w.notes.push(f.value); }, stop() {} }; } }
  Object.assign(window, { AudioContext: Fake }); Object.defineProperty(navigator, "vibrate", { value: () => { w.buzzes++; return true; }, configurable: true });
});
const heard = (p: Page) => p.evaluate(() => { const w = window as unknown as { notes: number[]; made: number; buzzes: number }; return { notes: w.notes, made: w.made, buzzes: w.buzzes }; });
test("each gauge gives one flash, one tick and, only if sound is on, one note", async ({ page }) => {
  await deaf(page); await page.goto("/?wave=2398"); await expect(page.getByRole("button", { name: "Sound" })).toBeVisible(); await done(page); await live(page);
  const first = await heard(page); expect(first).toMatchObject({ notes: [], made: 0 }); expect(first.buzzes).toBe(4); // four gauges heard this wave
  const all = async () => { await slider(page).focus(); await page.keyboard.press("End"); await page.waitForTimeout(900); }; await all(); expect((await heard(page)).buzzes).toBe(8); expect((await heard(page)).made).toBe(0);
  const b = page.getByRole("button", { name: "Sound" }); await expect(b).toHaveAttribute("aria-pressed", "false"); await b.click(); await expect(b).toHaveAttribute("aria-pressed", "true"); expect((await heard(page)).notes).toHaveLength(1);
  await slider(page).focus(); await page.keyboard.press("Home"); await page.waitForTimeout(700); expect((await heard(page)).notes).toHaveLength(1); // silent on the way back
  await all(); const n = (await heard(page)).notes.slice(1); expect(n).toHaveLength(4); expect(n).toEqual([...n].sort((x, y) => y - x)); expect(n[0]).toBeGreaterThan(n[3]!); // nearest first, and highest
  await page.goto("/?wave=2398"); await done(page); await expect(b).toHaveAttribute("aria-pressed", "true"); expect((await heard(page)).notes).toEqual([]); // kept, but silent until a tap
  await b.click(); await slider(page).focus(); await page.keyboard.press("End"); await page.waitForTimeout(800); expect((await heard(page)).notes).toEqual([]);
});

const clock = (p: Page) => stage(p).getByRole("slider", { name: /move this clock/ }), pin = (p: Page) => p.evaluate(() => (window as unknown as { orphan: { clay: { pin: { lat: number; lon: number } | null } } }).orphan.clay.pin);
const pulled = async (p: Page, by: number) => { await clock(p).focus(); const now = +(await clock(p).inputValue()), n = Math.abs(by - now) / 5; for (let i = 0; i < n; i++) await p.keyboard.press(by > now ? "ArrowRight" : "ArrowLeft"); await p.waitForTimeout(700); };
test("one gauge's clock is pulled by hand, the pin and the km follow, and it all goes back", async ({ page }) => {
  await page.goto("/?wave=2398"); await done(page); await live(page); await page.waitForTimeout(2200); const whole = () => page.evaluate(() => JSON.stringify((window as unknown as { orphan: { clay: unknown } }).orphan.clay)), rest = await whole(), home = await pin(page);
  await stage(page).getByRole("button", { name: "Move one gauge’s clock" }).click(); await expect(page.locator(".answer .figure")).toHaveText("90 km"); await clear(page, "moving a clock");
  const b = (await clock(page).boundingBox())!, y = b.y + b.height / 2, at = (k: number) => b.x + 14 + (b.width - 28) * k; expect(b.height).toBeGreaterThanOrEqual(44);
  await page.mouse.move(at(.5), y); await page.mouse.down(); const seen = new Set<string>();
  for (const k of [.55, .6, .65, .7, .6, .4, .3]) { await page.mouse.move(at(k), y, { steps: 4 }); await page.waitForTimeout(400); seen.add(await page.locator(".answer").innerText()); if (k === .6) await page.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-clock.jpg`, type: "jpeg", quality: 72 }); }
  await page.mouse.up(); expect(seen.size).toBeGreaterThan(2); await expect(page.locator(".time output")).toHaveText(/early$/); await expect(page.getByText(/’s clock is .* early\. Before that I was/)).toBeVisible(); expect(await pin(page)).not.toEqual(home);
  await stage(page).getByRole("button", { name: "Next gauge" }).click(); await expect(clock(page)).toHaveValue("0"); await expect(page.locator(".answer .figure")).toHaveText("90 km"); expect(await pin(page)).toEqual(home);
  await pulled(page, 20); await stage(page).getByRole("button", { name: "Put it back" }).click(); await page.waitForTimeout(500); expect(await whole()).toBe(rest); await expect(slider(page)).toHaveValue("0");
});
test("a tap on a gauge takes hold of its clock, by keyboard and with less motion too, and 3 hours is the most", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/?wave=5413"); await done(page); await live(page);
  const g = await page.evaluate(() => (window as unknown as { orphan: { clay: { beads: { lat: number; lon: number }[] } } }).orphan.clay.beads), all = (await Promise.all(g.map((x) => spot(page, x.lat, x.lon)))).filter((q) => q !== null); expect(all.length).toBeGreaterThan(0);
  const lens = await page.locator(".lens").evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: getComputedStyle(e).visibility === "hidden" ? 0 : r.width / 2 }; }), q = all.find((s) => Math.hypot(s.x - lens.x, s.y - lens.y) > lens.r + 6)!;
  await page.mouse.click(q.x + 8, q.y); await expect(clock(page)).toBeVisible(); await expect(stage(page)).toHaveAttribute("data-phase", "done");
  await clock(page).focus(); await page.keyboard.press("End"); await expect(clock(page)).toHaveAttribute("aria-valuetext", /^3 h 0 min late/); await expect(page.locator(".time output")).toHaveText("3 h 0 min late");
});
test("an answer is never left out of sight after a fling, and tapping the gauge in your hand changes nothing", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page); const b = await ball(page); await stage(page).getByRole("button", { name: "Watch a real one" }).click(); await page.waitForTimeout(500);
  await page.mouse.move(b.x - b.r * .7, b.y); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(b.x - b.r * .7 + i * b.r * .11, b.y); await page.waitForTimeout(12); } await page.mouse.up();
  await done(page); await page.waitForTimeout(1500);
  const far = await page.evaluate(() => { type S = { lat: number; lon: number }; const o = (window as unknown as { orphan: S & { clay: { pin: S; source: S } } }).orphan, R = Math.PI / 180, off = (p: S) => Math.acos(Math.sin(o.lat * R) * Math.sin(p.lat * R) + Math.cos(o.lat * R) * Math.cos(p.lat * R) * Math.cos((p.lon - o.lon) * R)) / R; return Math.max(off(o.clay.pin), off(o.clay.source)); });
  expect(far).toBeLessThan(56);
  await stage(page).getByRole("button", { name: "Move one gauge’s clock" }).click(); const s = stage(page).getByRole("slider");
  type C = { pin: { lat: number; lon: number }; beads: { lat: number; lon: number; bad?: boolean }[] };
  const farthest = () => page.evaluate(() => { const c = (window as unknown as { orphan: { clay: C } }).orphan.clay, off = (x: { lat: number; lon: number }) => Math.hypot(x.lat - c.pin.lat, ((x.lon - c.pin.lon + 540) % 360) - 180); return !!c.beads.reduce((a, x) => (off(x) > off(a) ? x : a)).bad; }); // well away from the magnifier, so it shows where the bare globe has it
  for (let i = 0; i < 12 && !(await farthest()); i++) { await stage(page).getByRole("button", { name: "Next gauge" }).click(); await page.waitForTimeout(900); } expect(await farthest()).toBe(true);
  await s.focus(); for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowRight"); await expect(page.locator(".time output")).toHaveText("1 h 30 min late"); await page.waitForTimeout(1500);
  const words = await page.locator(".say").innerText(), held = await page.evaluate(() => { const c = (window as unknown as { orphan: { clay: { beads: { lat: number; lon: number; bad?: boolean }[] } } }).orphan.clay; return c.beads.find((x) => x.bad)!; });
  const q = (await spot(page, held.lat, held.lon))!; await page.mouse.click(q.x, q.y); await page.waitForTimeout(600); await expect(s).toHaveValue("90"); expect(await page.locator(".say").innerText()).toBe(words);
});

type Dot = { lat: number; lon: number };
const away = (p: Page) => p.evaluate(() => { const o = (window as unknown as { orphan: Dot & { clay: { pin: Dot | null; source: Dot | null } } }).orphan, R = Math.PI / 180, off = (q: Dot | null) => (q ? Math.acos(Math.sin(o.lat * R) * Math.sin(q.lat * R) + Math.cos(o.lat * R) * Math.cos(q.lat * R) * Math.cos((q.lon - o.lon) * R)) / R : 0); return Math.max(off(o.clay.pin), off(o.clay.source)); });
test("a fling in the last moment before the answer does not carry it out of sight", async ({ page }) => {
  test.slow(); let gliding = false;
  for (let turn = 0; turn < 6 && !gliding; turn++) { // until the answer comes just after the hand let go
    await page.goto("/"); await ready(page); await live(page); const b = await ball(page);
    await page.evaluate(({ x, y, r, late }) => { // the page itself makes the moves, so the moment is right on any machine
      const c = document.querySelector("canvas[role=img]")!, st = document.querySelector(".stage")!, w = window as unknown as { gliding?: boolean }; let i = 0, on = false;
      const say = (type: string, px: number, buttons: number) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: "mouse", button: type === "pointermove" ? -1 : 0, buttons, clientX: px, clientY: y }));
      Element.prototype.setPointerCapture = () => {};
      const go = () => { if (w.gliding !== undefined) return; const k = i++ - late; if (k >= 0) one(k % 16); requestAnimationFrame(go); }, one = (k: number) => { if (!k) say("pointerdown", x - r * .2, 1); else if (k < 6) say("pointermove", x - r * .2 + k * r * .06, 1); else if (k === 6) say("pointerup", x + r * .1, 0); };
      new MutationObserver(() => { const now = st.getAttribute("data-phase"); if (now === "back" && !on) { on = true; go(); } if (now === "done" && w.gliding === undefined) w.gliding = i > late && (i - late) % 16 > 6 && (i - late) % 16 < 14; }).observe(st, { attributes: true });
    }, { ...b, late: turn * 3 });
    await stage(page).getByRole("button", { name: "Watch a real one" }).click(); await done(page); gliding = !!(await page.evaluate(() => (window as unknown as { gliding?: boolean }).gliding));
  }
  expect(gliding).toBe(true); await page.waitForTimeout(1800); expect(await away(page)).toBeLessThan(56);
});
test("an answer that comes while a hand holds the globe turned away is in sight once the hand lets go", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page); const b = await ball(page);
  await stage(page).getByRole("button", { name: "Watch a real one" }).click(); await expect(stage(page)).toHaveAttribute("data-phase", "back", { timeout: 20_000 });
  await page.evaluate(({ x, y, r }) => { // turned as far as it goes, then held until the answer is there
    const c = document.querySelector("canvas[role=img]")!, w = window as unknown as { say: (type: string, px: number, buttons: number) => void }; Element.prototype.setPointerCapture = () => {};
    w.say = (type, px, buttons) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: "mouse", button: type === "pointermove" ? -1 : 0, buttons, clientX: px, clientY: y }));
    w.say("pointerdown", x - r * .9, 1); w.say("pointermove", x + r * .9, 1);
  }, b);
  await done(page); expect(await away(page)).toBeGreaterThan(56); await page.waitForTimeout(300);
  await page.evaluate(({ x, r }) => (window as unknown as { say: (type: string, px: number, buttons: number) => void }).say("pointerup", x + r * .9, 0), b);
  await page.waitForTimeout(600); expect(await away(page)).toBeLessThan(56);
});
const hands = (p: Page) => p.evaluate(() => { const c = document.querySelector("canvas[role=img]")!; Element.prototype.setPointerCapture = () => {};
  (window as unknown as { say: unknown }).say = (type: string, px: number, py: number, buttons: number) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: "mouse", button: type === "pointermove" ? -1 : 0, buttons, clientX: px, clientY: py })); });
const say = (p: Page, type: string, x: number, y: number, buttons: number) => p.evaluate(([t, a, b, c]) => (window as unknown as { say: (t: string, a: number, b: number, c: number) => void }).say(t as string, a as number, b as number, c as number), [type, x, y, buttons] as const);
test("a press that began before the answer came changes nothing on it", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page); const b = await ball(page); await hands(page); await stage(page).getByRole("button", { name: "Watch a real one" }).click(); await expect(stage(page)).toHaveAttribute("data-phase", "back", { timeout: 20_000 });
  await say(page, "pointerdown", b.x + b.r * .6, b.y + b.r * .2, 1); await done(page); const words = await page.locator(".say").innerText(); await say(page, "pointerup", b.x + b.r * .6, b.y + b.r * .2, 0); await page.waitForTimeout(700);
  await expect(stage(page)).toHaveAttribute("data-phase", "done"); expect(await page.locator(".say").innerText()).toBe(words); await expect(stage(page).getByRole("button", { name: "Hide one yourself" })).toBeVisible();
});
test("in the game too, the globe never moves under a hand when the answers come", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => .5; }); await page.goto("/"); await ready(page); await live(page); const b = await ball(page); await hands(page); await page.locator(".versus").getByRole("button").click(); await expect(stage(page)).toHaveAttribute("data-phase", "guess");
  await page.evaluate(() => { const o = (window as unknown as { orphan: Dot }).orphan; o.lat = 0; o.lon = -30; }); await page.locator("canvas[role=img]").focus(); await page.keyboard.press("Enter"); const g = stage(page).getByRole("button", { name: "This is my guess" }); await g.click(); await expect(stage(page)).toHaveAttribute("data-phase", "back", { timeout: 20_000 });
  await say(page, "pointerdown", b.x, b.y, 1); await say(page, "pointermove", b.x + b.r * .5, b.y, 1); const at = () => page.evaluate(() => { const o = (window as unknown as { orphan: Dot }).orphan; return [o.lat, o.lon]; }), was = await at();
  await done(page); await page.waitForTimeout(300); expect(await at()).toEqual(was); await say(page, "pointerup", b.x + b.r * .5, b.y, 0); await page.waitForTimeout(600); await expect(stage(page)).toHaveAttribute("data-phase", "done");
});
const glass = (p: Page) => p.evaluate(() => { const g = [...document.querySelectorAll<HTMLElement>(".stage *")].find((e) => e.style.transform.startsWith("translate(") && e.style.width && e.style.visibility === "visible"); if (!g) return null; const b = g.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 }; });
test("with the magnifier half closed, a gauge that shows beside it can still be tapped", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); let tapped = false;
  for (const id of [2398, 5676, 5824, 5507, 5684]) {
    await page.goto(`/?wave=${id}`); if (!(await page.waitForSelector('.stage[data-phase="done"]', { timeout: 20_000 }).catch(() => null))) continue; await live(page); await page.waitForTimeout(600);
    const full = await glass(page); if (!full) continue; await slider(page).focus();
    for (let i = 0; i < 26 && !tapped; i++) {
      await page.keyboard.press("ArrowRight"); await page.waitForTimeout(120); const l = await glass(page); if (!l) break;
      const all = await page.evaluate(() => (window as unknown as { orphan: { clay: { beads: Dot[] } } }).orphan.clay.beads.map(({ lat, lon }) => ({ lat, lon })));
      for (const g of all) { const q = await spot(page, g.lat, g.lon); if (!q) continue; const d = Math.hypot(q.x - l.x, q.y - l.y); if (d < l.r + 14 || d > full.r - 4) continue;
        await page.mouse.click(q.x, q.y); await expect(stage(page).getByRole("button", { name: "Put it back" })).toBeVisible({ timeout: 4000 }); await expect(stage(page)).toHaveAttribute("data-phase", "done"); tapped = true; break; }
    }
    if (tapped) break;
  }
  expect(tapped, "one of these waves has a gauge beside the half closed magnifier").toBe(true);
});
test("a press that starts beside a gauge and ends on it leaves no dip behind", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); let ok = false;
  for (const id of [2398, 5676, 5824, 5507, 5684]) {
  if (ok) break; await page.goto(`/?wave=${id}`); if (!(await page.waitForSelector('.stage[data-phase="done"]', { timeout: 20_000 }).catch(() => null))) continue; await live(page); await page.waitForTimeout(600);
  const all = await page.evaluate(() => (window as unknown as { orphan: { clay: { beads: Dot[] } } }).orphan.clay.beads.map(({ lat, lon }) => ({ lat, lon })));
  const l = await glass(page), spots = (await Promise.all(all.map((g) => spot(page, g.lat, g.lon)))).filter((q) => !!q && (!l || Math.hypot(q.x - l.x, q.y - l.y) > l.r + 65)); // clear of the magnifier
  for (const q of spots) for (let a = 0; a < 8 && !ok; a++) {
    if (!q) break; const u = Math.cos(a * Math.PI / 4), v = Math.sin(a * Math.PI / 4);
    await page.mouse.move(q.x + u * 25, q.y + v * 25); await page.mouse.down(); const dips = (await orphan(page)).press?.down;
    if (!dips) { await page.mouse.move(q.x + u * 60, q.y + v * 60, { steps: 4 }); await page.mouse.move(q.x + u * 25, q.y + v * 25); await page.mouse.up(); await page.waitForTimeout(100); if (await stage(page).getByRole("button", { name: "Put it back" }).isVisible()) await stage(page).getByRole("button", { name: "Put it back" }).click(); continue; }
    await page.mouse.move(q.x + u * 19, q.y + v * 19); await page.mouse.up(); await expect(stage(page).getByRole("button", { name: "Put it back" })).toBeVisible(); expect((await orphan(page)).press?.down ?? false).toBe(false); ok = true;
  }
  }
  expect(ok, "a gauge with open sea beside it").toBe(true);
});

test("Try it yourself with a hand on it: the ring goes when the globe turns, a land tap runs in the nearest sea, and the slider, the clock and the game work after it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await ready(page); await live(page);
  const s = stage(page), press = (name: string) => s.getByRole("button", { name }).click(), note = page.locator(".note"), ring = page.locator(".ring");
  await press("Try it yourself"); await expect(ring).toBeVisible(); await page.locator("canvas[role=img]").focus(); await page.keyboard.press("ArrowRight"); await expect(ring).toHaveCount(0);
  const p = (await spot(page, -25, 134))!; await page.mouse.click(p.x, p.y); await done(page);
  await expect(note).toHaveText("That was land, so I hid it in the nearest sea."); await expect(note).toHaveCSS("background-color", "rgb(185, 42, 4)");
  const answer = await page.locator(".answer").innerText(), time = s.getByRole("slider"); await time.focus(); for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await expect(s.locator(".time output")).toHaveText(/\d+ (h|min)/); for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowLeft"); await expect(page.locator(".answer")).toHaveText(answer);
  await press("Move one gauge’s clock"); await expect(s.getByRole("button", { name: "Put it back" })).toBeVisible(); await press("Put it back"); await expect(page.locator(".answer")).toHaveText(answer);
  await press("Beat the app"); await expect(s).toHaveAttribute("data-phase", "guess"); await expect(note).toHaveCount(0); await expect(ring).toHaveCount(0);
  await press("Leave the game"); await ready(page); await expect(page.locator(".say h1")).toContainText("Tap any sea."); await expect(s.getByRole("button", { name: "Pick a spot for me" })).toBeVisible();
});

test("leaving an answer while the slider still catches up leaves nothing of it behind", async ({ page }) => {
  await open(page); await stage(page).getByRole("button", { name: "Watch a real one" }).click(); await done(page); await page.waitForTimeout(2500);
  const after = await page.evaluate(async () => { // both in one go, as a quick hand would
    const el = document.querySelector<HTMLInputElement>(".time input")!; el.value = "900"; el.dispatchEvent(new Event("input", { bubbles: true }));
    [...document.querySelectorAll<HTMLButtonElement>(".act button")].find((x) => x.textContent === "Hide one yourself")!.click();
    await new Promise((ok) => setTimeout(ok, 1200)); const c = (window as unknown as { orphan: { clay: { pin: unknown; beads: unknown[]; waves: { hours: number }[] } } }).orphan.clay; return { pin: !!c.pin, beads: c.beads.length, hours: c.waves.map((w) => w.hours) };
  });
  expect(after).toEqual({ pin: false, beads: 0, hours: [5.5] });
});
