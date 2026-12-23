import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
const WARNING = "For past waves only. In a real event follow official warnings.";
const stage = (p: Page) => p.locator(".stage");
const done = (p: Page) => expect(stage(p)).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
const shot = (p: Page, name: string) => p.screenshot({ path: `docs/screenshots/first-app/${test.info().project.name}-${name}.png` });

test("one tap finds the 1946 wave in under 10 seconds, counted from page load", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto("/");
  await page.getByRole("button", { name: "Find where the 1946 wave started" }).click();
  await done(page);
  const seconds = (Date.now() - start) / 1000;
  console.log(`page load to pin: ${seconds.toFixed(1)} s`);
  await expect(page.locator(".answer")).toHaveText(/^\d+ km from the recorded source$/);
  await shot(page, "found");
  expect(errors).toEqual([]);
  expect(seconds).toBeLessThan(10);
});

test("first screen: one button, the warning, no sideways scroll, no axe problems", async ({ page }) => {
  await page.goto("/");
  await expect(stage(page)).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  await expect(stage(page).getByRole("button")).toHaveCount(1);
  await expect(stage(page).getByText(WARNING)).toBeInViewport();
  await expect(stage(page).getByRole("button")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await shot(page, "first");
  await page.screenshot({ path: `docs/screenshots/first-app/${test.info().project.name}-whole.png`, fullPage: true });
});

test("hide one yourself: tap land, tap sea, break a clock", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Find where the/ }).click(); await done(page);
  await page.getByRole("button", { name: "Hide one yourself" }).click();
  const box = (await page.locator(".slot").boundingBox())!;
  const tap = async (x: number, y: number) => page.mouse.click(box.x + box.width * x, box.y + box.height * y);
  await tap(0.7, 0.4); // Canada
  await expect(page.locator(".note")).toHaveText("That spot is land. Tap the sea.");
  await tap(0.5, 0.62); // open Pacific
  await expect(stage(page)).toHaveAttribute("data-phase", /working|done/);
  await done(page);
  await expect(page.locator(".answer")).toHaveText(/km from where you hid it|Can’t tell/);
  await shot(page, "hidden");
  await page.getByRole("button", { name: "Break one clock" }).click();
  await expect(page.getByText(/was set 3 hours wrong/)).toBeVisible({ timeout: 60_000 });
  await shot(page, "broken");
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => v.id)).toEqual([]);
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
