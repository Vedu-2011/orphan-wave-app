import { chromium, expect, test } from "@playwright/test";
import { done, globe, live, paint, ready, spot, stage } from "./help";
// Computers with no graphics chip, and ones whose chip gives up, get a globe drawn by the main processor.
const open = async (args: string[], baseURL: string) => { const b = await chromium.launch({ args: ["--mute-audio", ...args] }), o = test.info().project.use; return { b, page: await b.newPage({ baseURL, viewport: o.viewport!, isMobile: !!o.isMobile, hasTouch: !!o.hasTouch }) }; };

for (const [kind, args] of [["with no WebGL", ["--disable-gpu", "--disable-3d-apis"]], ["when the processor pretends to be a graphics chip", ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]]] as const) test(`${kind} the globe is still there, and a tap is answered within 7 seconds`, async ({ baseURL }) => {
  const { b, page } = await open([...args], baseURL!), errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/"); await ready(page); await live(page); await page.waitForTimeout(1500);
  expect((await paint(page)).blue).toBeGreaterThan(5000);
  expect(await page.locator("canvas[role=img]").evaluate((c: HTMLCanvasElement) => !!c.getContext("2d"))).toBe(true);
  const p = (await spot(page, 12, 175))!, start = Date.now(); await page.mouse.click(p.x, p.y); await done(page);
  const seconds = (Date.now() - start) / 1000; console.log(`${kind}, tap to answer: ${seconds.toFixed(1)} s`);
  await expect(page.locator(".answer")).toHaveText(/km from where you hid it|Can’t tell/);
  expect(seconds).toBeLessThan(7); expect(errors).toEqual([]);
  await b.close();
});

test("if the graphics chip gives up, the drawn globe takes over with everything on it", async ({ page }) => {
  await page.goto("/"); await ready(page); await live(page);
  await stage(page).getByRole("button", { name: "Watch a real one" }).click(); await done(page); await page.waitForTimeout(1000);
  await page.locator("canvas[role=img]").evaluate((c: HTMLCanvasElement) => c.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext());
  await page.waitForTimeout(900);
  expect(await page.locator("canvas[role=img]").evaluate((c: HTMLCanvasElement) => !!c.getContext("2d"))).toBe(true);
  const seen = await paint(page); expect(seen.blue).toBeGreaterThan(5000); expect(seen.red).toBeGreaterThan(60);
  expect((await globe(page)).pin).toBe(true);
});
