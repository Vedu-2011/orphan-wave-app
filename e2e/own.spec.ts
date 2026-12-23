import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const shot = (p: Page, name: string) => p.screenshot({ path: `docs/screenshots/screens/${test.info().project.name}-${name}.jpg`, type: "jpeg", quality: 72, fullPage: true });
const clean = async (p: Page) => {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page: p as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await expect(p.locator(".last")).toBeInViewport({ ratio: 1 });
};

test("one tap from the first screen, an example runs, and the report saves", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("link", { name: "Use your own gauge times" }).click();
  await expect(page.getByText("This is not a warning tool.")).toBeInViewport();
  await page.getByRole("button", { name: "Try Bismarck Sea, 2002" }).click();
  await expect(page.getByRole("status")).toContainText(/Reading|Opening|Tracing/);
  const answer = page.locator("#answer");
  await expect(answer).toHaveText("Best fit: the wave started near 3.25° S, 143.75° E", { timeout: 80_000 });
  await expect(answer).toBeFocused(); await expect(answer).toBeInViewport();
  await expect(page.locator(".result tbody tr")).toHaveCount(4);
  await expect(page.getByText("The recorded source is 90 km from the spot below.")).toBeVisible();
  await clean(page); await shot(page, "own-found");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save the report" }).click()]);
  expect(file.suggestedFilename()).toBe("orphan-wave-report-2002-09-08.html");
  const html = readFileSync((await file.path())!, "utf8");
  for (const part of ["3.25° S, 143.75° E", "WAKE ISLAND", "not a warning tool", "How far to trust it", "<svg"]) expect(html).toContain(part);
  // The saved file works by itself, with nothing fetched.
  const saved = await page.context().newPage(); await saved.setContent(html);
  expect(await saved.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page: saved as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await shot(saved, "own-report");
  expect(errors).toEqual([]);
});

test("mistakes are explained, a wave from today is refused, and too few gauges gives \"Can't tell\"", async ({ page }) => {
  await page.goto("/own");
  const list = page.getByLabel("Gauge times, one gauge on each line"), day = page.getByLabel("Day of the wave"), go = page.getByRole("button", { name: "Find where it started" }), note = page.locator(".own .note");
  await go.click(); await expect(note).toHaveText("The list is empty.");
  const three = "gauge,latitude,longitude,time\nSitka,57.05,-135.34,174\nHonolulu,21.31,-157.87,274\nTalara,-4.58,-81.28,870";
  await list.fill(three); await go.click(); await expect(note).toContainText("Tell me the day of the wave");
  await day.fill(new Date().toISOString().slice(0, 10)); await go.click(); await expect(note).toContainText("past waves only");
  await day.fill("1946-04-01"); await list.fill(three.replace("57.05", "north")); await go.click(); await expect(note).toContainText('Line 2 (Sitka): latitude "north"');
  await list.fill(three); await expect(note).toHaveCount(0);
  await go.click(); await expect(page.locator("#answer")).toHaveText("Can’t tell where the wave started", { timeout: 80_000 });
  await expect(page.getByText("I need at least 4 gauges and you gave 3.")).toBeVisible();
  await clean(page); await shot(page, "own-cant-tell");
  await list.press("End"); await list.pressSequentially(" "); await expect(page.locator(".result")).toHaveCount(0); // an old answer never sits under a new list
});

test("a run can be stopped, and a failed download can be tried again", async ({ page }) => {
  let block = true;
  await page.context().route("**/sea-fine.bin.gz", (r) => (block ? r.abort() : r.continue()));
  await page.goto("/own");
  await page.getByRole("button", { name: "Try Kuril Islands, 1995" }).click();
  await expect(page.locator(".own .note")).toContainText("did not load"); block = false;
  await page.getByRole("button", { name: "Try Alaska, 1946" }).click();
  await expect(page.locator("#answer")).toContainText("56.25° N, 163.75° W", { timeout: 80_000 }); await expect(page.getByText(/312 km from the spot below, on the other side/)).toBeVisible();
  await page.getByRole("button", { name: "Try Bismarck Sea, 2002" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("status")).toHaveText("");
  const go = page.getByRole("button", { name: "Find where it started" }); await expect(go).toBeFocused(); // the keyboard keeps its place
  await page.getByRole("button", { name: "Try Kuril Islands, 1995" }).click();
  await expect(page.locator("#answer")).toContainText("Best fit", { timeout: 80_000 });
  await expect(page.getByText(/This one fools me/)).toBeVisible();
  await go.click(); await expect(page.locator(".result")).toHaveCount(0);
  await expect(page.locator("#answer")).toContainText("Best fit", { timeout: 80_000 }); await expect(page.getByText(/This one fools me/)).toBeVisible(); // the warning stays on a second run
});
test("on a slow line the buttons wait until they work", async ({ page }) => {
  let hold = true;
  await page.route("**/*.js", async (r) => { while (hold) await new Promise((ok) => setTimeout(ok, 100)); await r.continue(); });
  await page.goto("/own", { waitUntil: "commit" });
  const go = page.getByRole("button", { name: "Try Alaska, 1946" });
  await expect(go).toBeDisabled(); hold = false;
  await go.click(); await expect(page.getByRole("status")).not.toHaveText("");
});
