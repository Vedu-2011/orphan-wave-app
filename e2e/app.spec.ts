import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
const WARNING = "For past waves only. In a real event follow official warnings.";
const stage = (p: Page) => p.locator(".stage");
const done = async (p: Page) => {
  await expect(stage(p)).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  await p.evaluate(() => scrollTo(0, 0));
  await expect(stage(p).getByText(WARNING)).toBeInViewport({ ratio: 1 }); // all of it, on every result
  const cover = await p.evaluate(() => document.querySelector(".act")!.getBoundingClientRect().bottom - document.querySelector(".stage .warning")!.getBoundingClientRect().top);
  expect(cover, "buttons are not under the warning").toBeLessThanOrEqual(1);
};
/** Counts canvas pixels: pin and patch pink, and the exact foam colour of the rings. */
const paint = (p: Page) => p.locator("canvas").evaluate((c: HTMLCanvasElement) => {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let pink = 0, foam = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i]! > d[i + 1]! + 60 && d[i + 2]! > d[i + 1]! + 30) pink++; if (d[i] === 234 && d[i + 1] === 250 && d[i + 2] === 244) foam++; }
  return { pink, foam };
});
const shot = (p: Page, name: string) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72 });

test("one tap finds the 2002 wave in under 10 seconds, counted from page load", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto("/");
  await page.getByRole("button", { name: "Find where the 2002 wave started" }).click();
  await done(page);
  const seconds = (Date.now() - start) / 1000;
  console.log(`page load to pin: ${seconds.toFixed(1)} s`);
  await expect(page.locator(".answer")).toHaveText("90 km from the recorded source");
  // The good example is never the only number on screen.
  await expect(page.getByText("The middle miss of all 38 test waves is 126 km.")).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("I picked this one. The app had never been tuned on it, and it did better here than on most. Of the 7 test waves it answered, this is the closest. Their middle miss is 246 km.")).toBeInViewport({ ratio: 1 });
  const after = await paint(page);
  expect(after.pink).toBeGreaterThan(400); expect(after.foam).toBeGreaterThan(200); // pin and rings are really drawn
  await expect(page.getByRole("button", { name: "Hide one yourself" })).toBeFocused();
  await shot(page, "found");
  expect(errors).toEqual([]);
  expect(seconds).toBeLessThan(10);
});

test("first screen: one button, the warning, no sideways scroll, no axe problems", async ({ page }) => {
  await page.goto("/");
  await expect(stage(page)).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  await expect(stage(page).getByRole("button")).toHaveCount(1);
  expect((await paint(page)).pink).toBe(0);
  await expect(stage(page).getByText(WARNING)).toBeInViewport();
  await expect(stage(page).getByRole("button")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await shot(page, "first");
  await page.getByRole("heading", { name: "How close it gets" }).scrollIntoViewIfNeeded();
  await expect(page.locator(".last")).toBeInViewport();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-whole.jpg`, type: "jpeg", quality: 72, fullPage: true });
});

test("hide one yourself: tap land, tap sea, break a clock", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Find where the/ }).click(); await done(page);
  await page.getByRole("button", { name: "Hide one yourself" }).click();
  const box = (await page.locator(".slot").boundingBox())!;
  const tap = async (x: number, y: number) => page.mouse.click(box.x + box.width * x, box.y + box.height * y);
  await tap(0.5, 0.68); // Australia
  await expect(page.locator(".note")).toHaveText("That spot is land. Tap the sea.");
  await tap(0.7, 0.4); // open Pacific
  await expect(stage(page)).toHaveAttribute("data-phase", /working|done/);
  await done(page);
  await expect(page.locator(".answer")).toHaveText(/km from where you hid it|Can’t tell/);
  await shot(page, "hidden");
  await page.getByRole("button", { name: "Break one clock" }).click();
  await expect(page.getByText(/was set 3 hours wrong/)).toBeVisible({ timeout: 60_000 });
  await shot(page, "broken");
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test("Alaska 1946 is second in the list, with its miss on the button", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const list = page.locator(".waves button");
  await expect(list).toHaveCount(6); await expect(list.nth(0)).toContainText("Bismarck Sea, 2002"); await expect(list.nth(0)).toContainText("90 km off");
  await expect(list.nth(1)).toContainText("Alaska, 1946"); await expect(list.nth(1)).toContainText("312 km off");
  await list.nth(1).click(); await done(page);
  await expect(page).toHaveURL(/wave=1762/);
  await expect(page.locator(".answer")).toHaveText("312 km from the recorded source");
  await expect(page.getByText("I used this wave to choose the rule")).toBeVisible();
  await expect(page.getByText("I picked this one")).toHaveCount(0);
  await shot(page, "alaska");
});

test("the wave that fools it says so", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Kuril Islands, 1995/ }).click(); await done(page);
  await expect(page.locator(".answer")).toHaveText(/^6,\d\d\d km from the recorded source$/);
  await expect(page.getByText(/This one fooled me/)).toBeVisible();
  await shot(page, "fooled");
});

test("a failed download gives a plain message and a second try works", async ({ page }) => {
  let block = true;
  await page.context().route("**/data/tt/**", (r) => (block ? r.abort() : r.continue()));
  await page.goto("/");
  const button = page.getByRole("button", { name: /Find where the/ });
  await button.click();
  await expect(page.locator(".note")).toContainText("did not load");
  block = false; await button.click(); await done(page);
});

test("\"Can't tell\" is a real answer, with the reason and no pin claim", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Find where the/ }).click(); await done(page);
  await page.getByRole("button", { name: "Hide one yourself" }).click();
  for (let i = 0; i < 25; i++) {
    await page.getByRole("button", { name: "Pick a spot for me" }).click(); await done(page);
    if ((await stage(page).getAttribute("data-answered")) === "false") break;
    await page.getByRole("button", { name: "Hide another" }).click();
  }
  await expect(page.locator(".answer")).toHaveText("Can’t tell");
  await expect(page.locator(".say p").first()).toContainText(/Too many places|disagree by|Fewer than/);
  expect((await paint(page)).pink).toBeGreaterThan(400); // the shaded patch
  await shot(page, "cant-tell");
});

test("dragging turns the globe and does not pick a spot; a second run and going back work", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Find where the/ }).click(); await done(page);
  await page.getByRole("button", { name: "Run it again" }).click(); await done(page);
  await page.getByRole("button", { name: "Hide one yourself" }).click();
  const box = (await page.locator(".slot").boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
  const look = () => page.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL().length);
  const before = await look();
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y, { steps: 5 }); await page.mouse.up();
  await expect(stage(page)).toHaveAttribute("data-phase", "pick");
  expect(await look()).not.toBe(before);
  await page.getByRole("button", { name: "Back to 2002" }).click(); await done(page);
  await expect(page.locator(".answer")).toHaveText("90 km from the recorded source");
});
