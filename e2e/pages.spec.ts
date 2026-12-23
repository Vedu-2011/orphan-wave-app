import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
const WARNING = "For past waves only. In a real event follow official warnings.";
const PAGES = [["/waves", "waves"], ["/misses", "misses"], ["/how", "how"], ["/own", "own"]] as const;
const shot = (p: Page, name: string, fullPage = false) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72, fullPage });

for (const [path, name] of PAGES) test(`${path}: loads clean, fits the screen, keeps the warning, no axe problems`, async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(path); await page.waitForLoadState("networkidle");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("nav a[aria-current]")).toHaveCount(path === "/own" ? 0 : 1); // /own opens from the first screen, not the menu
  await expect(page.locator(".last")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Every link and button is at least 24 px tall, unless it sits inside a sentence.
  expect(await page.evaluate(() => [...document.querySelectorAll("a, button")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.height < 24 && !e.closest("p, figcaption"); }).map((e) => e.outerHTML.slice(0, 80)))).toEqual([]);
  await shot(page, name);
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 20)); } });
  await expect(page.getByText(WARNING)).toBeInViewport();
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, `${name}-whole`, true);
  expect(errors).toEqual([]);
});

test("every wave is listed with its miss, and opens on the globe", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/waves");
  await expect(page.locator('tbody a[href*="wave="]')).toHaveCount(163);
  await page.goto("/misses");
  await expect(page.locator(".misses > li")).toHaveCount(7);
  await page.getByRole("link", { name: "Run this wave" }).first().click();
  await expect(page).toHaveURL(/wave=\d+/);
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  await expect(page.locator(".answer")).toHaveText(/km from the recorded source|Can’t tell/);
  expect(await page.evaluate(() => document.querySelector(".act")!.getBoundingClientRect().bottom - document.querySelector(".stage .warning")!.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
  await shot(page, "from-misses");
});

test("a wave number that does not exist still gives a working page", async ({ page }) => {
  await page.goto("/?wave=nope");
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  await expect(page.locator(".stage").getByRole("button").first()).toBeEnabled();
});

test("reduced motion: nothing moves on the first screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "ready", { timeout: 30_000 });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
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
    expect(await page.evaluate(() => document.querySelector(".act")!.getBoundingClientRect().bottom - document.querySelector(".stage .warning")!.getBoundingClientRect().top), `wave ${wave}`).toBeLessThanOrEqual(1);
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
