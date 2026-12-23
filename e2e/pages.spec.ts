import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
const WARNING = "For past waves only. In a real event follow official warnings.";
const PAGES = [["/waves", "waves"], ["/misses", "misses"], ["/how", "how"]] as const;
const shot = (p: Page, name: string, fullPage = false) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72, fullPage });

for (const [path, name] of PAGES) test(`${path}: loads clean, fits the screen, keeps the warning, no axe problems`, async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(path); await page.waitForLoadState("networkidle");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("nav a[aria-current]")).toHaveCount(1);
  await expect(page.getByText(WARNING)).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Every link and button is at least 24 px tall, unless it sits inside a sentence.
  expect(await page.evaluate(() => [...document.querySelectorAll("a, button")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.height < 24 && !e.closest("p"); }).map((e) => e.outerHTML.slice(0, 80)))).toEqual([]);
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
