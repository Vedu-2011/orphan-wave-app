import { readFileSync, writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium, expect, test, type Page } from "@playwright/test";
import { live, ready, spot } from "./help";

const SITE = "https://orphan-wave.vercel.app", HEADERS = JSON.parse(readFileSync("vercel.json", "utf8")).headers[0].headers as { key: string; value: string }[];
const PAGES = ["/", "/waves", "/misses", "/how", "/own", "/orphans", "/privacy"], NOWHERE = "/no-such-page";
const LIST = "gauge,latitude,longitude,time\nMy secret gauge,57.05,-135.34,174\nHonolulu,21.31,-157.87,274\nHilo,19.73,-155.06,290\nCrescent City,41.74,-124.18,330\nUnalaska,53.88,-166.54,95";

/** Everything the browser complains about. Left out: a page that does not exist saying so, and two hints about speed, not about anything blocked. */
function complaints(page: Page) {
  const out: string[] = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/status of 404|GPU stall due to ReadPixels|was preloaded using link preload but not used/.test(m.text())) out.push(m.text()); });
  page.on("pageerror", (e) => out.push(e.message));
  return out;
}

for (const path of [...PAGES, NOWHERE]) test(`${path} has the headers, its own address and words, one privacy link, and a quiet console`, async ({ page }) => {
  const said = complaints(page), res = (await page.goto(path))!;
  for (const { key, value } of HEADERS) expect(res.headers()[key.toLowerCase()], key).toBe(value);
  for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) expect(res.headers()["content-security-policy"]).toContain(rule);
  await page.waitForLoadState("networkidle");
  if (path !== NOWHERE) {
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe(path === "/" ? SITE : SITE + path);
    for (const tag of ["og:title", "og:description", "og:url", "og:image"]) await expect(page.locator(`meta[property="${tag}"]`), tag).toHaveCount(1);
    expect(await page.locator('meta[property="og:image"]').getAttribute("content")).toContain(`${SITE}/opengraph-image`);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1); await expect(page).toHaveTitle(/Orphan Wave/);
  }
  expect((await new AxeBuilder({ page: page as never }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  const link = page.locator("footer").getByRole("link", { name: "Privacy", exact: true });
  await expect(link).toHaveCount(1); await link.click();
  await expect(page).toHaveURL(/\/privacy$/); await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy");
  expect(said).toEqual([]);
});

test("no two pages share a title or a description, and no link inside the site is broken", async ({ page, request }) => {
  test.skip(test.info().project.name !== "laptop", "one run is enough");
  const titles = new Set<string>(), words = new Set<string>(), links = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path); titles.add(await page.title()); words.add((await page.locator('meta[name="description"]').getAttribute("content"))!);
    for (const h of await page.locator("a[href], link[href], img[src], script[src]").evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href || (a as HTMLImageElement).src))) if (new URL(h).origin === new URL(page.url()).origin) links.add(new URL(h).pathname);
  }
  expect([titles.size, words.size]).toEqual([PAGES.length, PAGES.length]);
  for (const l of [...links, "/robots.txt", "/sitemap.xml"]) expect((await request.get(l)).status(), l).toBe(200);
});

test("a script that was not in the page when it was built does not run", async ({ page }) => {
  // Someone finds a way to write into the page: try the three usual tricks.
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") return route.continue();
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace("</body>", `<script>window.got="inline"</script><img src="data:," onerror="window.got='onerror'"><script src="https://example.com/x.js"></script></body>`) });
  });
  const blocked: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) blocked.push(m.text()); });
  await page.goto("/how");
  await expect.poll(() => blocked.length).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(() => (window as { got?: string }).got)).toBeUndefined();
});

test("no page can put the app in a frame", async ({ page }) => {
  await page.route("**/framer.html", (r) => r.fulfill({ contentType: "text/html", body: `<iframe src="/"></iframe>` }));
  const refused = page.waitForEvent("console", (m) => /frame-ancestors/.test(m.text()));
  await page.goto("/framer.html"); await refused;
  expect(await page.frames()[1]!.getByRole("heading").count()).toBe(0);
});

test("what the privacy page says: a pasted list goes nowhere and nothing is stored", async ({ page, context }) => {
  const sent: string[] = []; await page.goto("/own"); await page.waitForLoadState("networkidle");
  context.on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  const run = async () => { await page.getByLabel("Day of the wave").fill("1964-03-28"); await page.getByRole("button", { name: "Find where it started" }).click(); const no = page.getByRole("button", { name: "No, it’s all one day" }); await expect(page.locator("#answer").or(no)).toBeVisible({ timeout: 80_000 }); if (await no.isVisible()) await no.click(); await expect(page.locator("#answer")).toBeVisible({ timeout: 80_000 }); };
  await page.getByLabel("Gauge times, one gauge on each line").fill(LIST); await run();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save the report" }).click()]);
  expect(readFileSync(await file.path(), "utf8")).toContain("My secret gauge");
  // The only files it asks for are the same four for everybody, whatever the list says.
  const asked = sent.filter((s) => !s.includes("/_next/") && !s.includes(" blob:")).map((s) => s.replace(/https?:\/\/[^/]+/, "").trim());
  expect(asked.filter((a) => !["GET /data/depth_05deg.u16.gz", "GET /data/settings.json", "GET /sea-fine.bin.gz", "GET /look/land-drawn.webp"].includes(a))).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length, (await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length])).toEqual([0, 0, 0, 0, 0]);
});

test("what the privacy page says: letters of another alphabet in a list ask for no extra file", async ({ page, context }) => {
  // A font split by alphabet would fetch one more file for these, and so tell the host which alphabet was pasted.
  const names = ["Ηράκλειο Ωκεανός", "Владивосток Їжак", "Đà Nẵng Quy Nhơn ư ạ ế", "Władysławowo Łódź ąęśćż", "İzmir ğış ō ū ā ʻ ₫ ₺", "宮古 여수 חיפה عدن ภูเก็ต"];
  const run = async (gauges: string[]) => {
    const asked = new Set<string>(), note = (r: { url(): string }) => { if (!r.url().startsWith("blob:")) asked.add(new URL(r.url()).pathname); };
    context.on("request", note); await page.goto("/own"); await page.waitForLoadState("networkidle");
    const list = page.getByLabel("Gauge times, one gauge on each line"), go = page.getByRole("button", { name: "Find where it started" }), text = LIST.split("\n").map((l, i) => i && gauges[i - 1] ? l.replace(/^[^,]+/, gauges[i - 1]!) : l).join("\n");
    // The names are shown in the box, in a red message, and in the answer.
    await list.fill(text.replace("57.05", "999")); await go.click(); await expect(page.getByText(gauges[0] ?? "My secret gauge").last()).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({ name: `${gauges[0] ?? "list"}.csv`, mimeType: "text/csv", buffer: Buffer.from(text) }); await expect(list).toHaveValue(text);
    await page.getByLabel("Day of the wave").fill("1964-03-28"); await go.click();
    const no = page.getByRole("button", { name: "No, it’s all one day" }), answer = page.locator("#answer"); await expect(answer.or(no)).toBeVisible({ timeout: 80_000 }); if (await no.isVisible()) await no.click(); await expect(answer).toBeVisible({ timeout: 80_000 });
    await page.evaluate(() => document.fonts.ready); await page.waitForLoadState("networkidle"); context.off("request", note); return [...asked].sort();
  };
  test.setTimeout(240_000); const plain = await run([]);
  expect(plain.filter((f) => f.endsWith(".woff2"))).toHaveLength(1);
  expect(await run(names.slice(0, 5))).toEqual(plain); expect(await run(names.slice(3))).toEqual(plain);
});

test("what the privacy page says: hiding a wave tells the host the part of the sea, never the spot", async ({ page, context }) => {
  const said = complaints(page), sent: string[] = []; await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/"); await ready(page); await live(page); await page.waitForLoadState("networkidle");
  context.on("request", (r) => { if (!/^blob:/.test(r.url())) sent.push(`${r.method()} ${new URL(r.url()).pathname}${new URL(r.url()).search}${r.postData() ?? ""}`); });
  const p = (await spot(page, -12, 170))!; await page.mouse.click(p.x, p.y);
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 }); await page.waitForLoadState("networkidle");
  const near = sent.filter((s) => /^GET \/look\/near\/\d+-\d+\.webp$/.test(s));
  expect(near.length).toBeGreaterThanOrEqual(4); expect(near.length).toBeLessThanOrEqual(8); // four round the spot, four round the answer
  expect(sent.filter((s) => !near.includes(s) && !/^GET \/(look|_next)\/[\w./-]+$/.test(s))).toEqual([]);
  await expect(page).toHaveURL(/\/$/); expect(said).toEqual([]);
});

test("what the privacy page says: the plainer globe, for a browser with no graphics chip, asks for nothing when a wave is hidden", async ({ baseURL }) => {
  const b = await chromium.launch({ args: ["--mute-audio", "--disable-gpu", "--disable-3d-apis"] }), page = await b.newPage({ baseURL, viewport: test.info().project.use.viewport! }), sent: string[] = [];
  await page.goto("/privacy"); await expect(page.locator("main")).toContainText("most browsers fetch close-up pictures"); await expect(page.locator("main")).toContainText("sometimes almost the exact spot"); await expect(page.locator("main")).toContainText("or draws too slowly, the page uses a plainer globe instead, sometimes only after a while. The plainer globe fetches none.");
  await page.goto("/"); await ready(page); await live(page); await page.waitForLoadState("networkidle");
  expect(await page.locator("canvas[role=img]").evaluate((c: HTMLCanvasElement) => !!c.getContext("2d"))).toBe(true);
  page.on("request", (r) => sent.push(new URL(r.url()).pathname));
  const p = (await spot(page, -12, 170))!; await page.mouse.click(p.x, p.y);
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 }); await page.waitForLoadState("networkidle");
  expect(sent).toEqual([]); await b.close();
});

test("what the privacy page says: a browser that hides its slow drawing starts on the detailed globe, then gets the plainer one, and that one asks for nothing", async ({ baseURL }) => {
  test.setTimeout(240_000); // a busy computer needs up to a minute for the swap
  // Some browsers don't say what draws the page. The app then starts on the detailed globe and swaps it once it proves too slow.
  const b = await chromium.launch({ args: ["--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), page = await b.newPage({ baseURL, viewport: test.info().project.use.viewport! }), sent: string[] = [];
  await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype, ext = P.getExtension, get = P.getParameter; P.getExtension = function (this: WebGL2RenderingContext, n: string) { return n === "WEBGL_debug_renderer_info" ? null : ext.call(this, n); } as typeof ext; P.getParameter = function (k) { return k === this.RENDERER ? "Mozilla" : get.call(this, k); }; });
  const first: string[] = []; page.on("request", (r) => first.push(new URL(r.url()).pathname)); await page.goto("/"); await ready(page);
  await expect.poll(() => first.some((f) => f.startsWith("/look/relief-")), { timeout: 30_000 }).toBe(true); // only the detailed globe asks for this one
  await expect.poll(() => first.includes("/look/land-drawn.webp"), { timeout: 120_000 }).toBe(true); // and only the plainer globe asks for this one
  await live(page); expect(await page.locator("canvas[role=img]").evaluate((c: HTMLCanvasElement) => !!c.getContext("2d"))).toBe(true); // asked last: on an empty canvas this question would itself make it plain
  await page.waitForLoadState("networkidle"); page.on("request", (r) => sent.push(new URL(r.url()).pathname));
  const p = (await spot(page, -12, 170))!; await page.mouse.click(p.x, p.y);
  await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 }); await page.waitForLoadState("networkidle");
  expect(sent).toEqual([]); await b.close();
});

test("what the privacy page says: the sound choice is the only thing kept, and it stays on the device", async ({ page, context }) => {
  const sent: string[] = [], kept = () => page.evaluate(async () => ({ local: { ...localStorage }, session: { ...sessionStorage }, bases: (await indexedDB.databases()).length, copies: (await caches.keys()).length, cookies: document.cookie }));
  const none = { local: {}, session: {}, bases: 0, copies: 0, cookies: "" }; await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?wave=2398"); await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 }); await page.waitForLoadState("networkidle"); expect(await kept()).toEqual(none);
  page.on("request", (r) => sent.push(r.url())); const button = page.getByRole("button", { name: "Sound", exact: true });
  await button.click(); expect(await kept()).toEqual({ ...none, local: { "orphan-wave-sound": "on" } });
  await page.locator(".time input").focus(); for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight"); // notes play, and the slider asks for nothing either
  await button.click(); expect(await kept()).toEqual({ ...none, local: { "orphan-wave-sound": "off" } }); await page.waitForTimeout(500); expect(sent).toEqual([]); expect(await context.cookies()).toEqual([]);
  await page.goto("/privacy"); await expect(page.locator("main")).toContainText("If you turn the sound on or off, your browser saves that choice on your device, and it is not sent anywhere.");
});

test("what the privacy page says: Beat the app never sends your pin, and moving a clock asks only for its program", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => .5; }); await page.emulateMedia({ reducedMotion: "reduce" });
  const names: string[][] = [], sent: string[] = []; page.context().on("request", (r) => { if (!/^blob:/.test(r.url())) sent.push(`${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, "")}${r.postData() ?? ""}`); });
  for (const turn of [-40, 0]) { // the same wave, with the pin in two far places
    await page.goto("/"); await ready(page); await live(page); await page.waitForLoadState("networkidle"); sent.length = 0;
    await page.locator(".versus").getByRole("button").click(); await expect(page.locator(".stage")).toHaveAttribute("data-phase", "guess", { timeout: 30_000 });
    await page.evaluate((lon) => { const o = (window as unknown as { orphan: { lat: number; lon: number } }).orphan; o.lat = 0; o.lon = lon - 130; }, turn);
    await page.locator("canvas[role=img]").focus(); await page.keyboard.press("Enter"); await page.getByRole("button", { name: "This is my guess" }).click();
    await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 }); await page.waitForLoadState("networkidle"); names.push([...sent].sort());
  }
  expect(names[0]!.some((s) => s.includes("/data/tt/")), "the wave's maps").toBe(true); expect(names[0]!.some((s) => s.includes("/look/near/")), "close-up pictures, so a pin in their names would show").toBe(true); expect(names[1]).toEqual(names[0]);
  for (const s of names[0]!) expect(s).toMatch(/^GET \/(data\/tt|look\/near|_next)\/[\w./-]+$/);
  await page.goto("/?wave=2398"); await expect(page.locator(".stage")).toHaveAttribute("data-phase", "done", { timeout: 60_000 }); await page.waitForLoadState("networkidle"); sent.length = 0;
  await page.getByRole("button", { name: "Move one gauge’s clock" }).click(); const clock = page.locator(".time input"); await clock.focus(); for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(1500); await page.waitForLoadState("networkidle"); expect(sent.length).toBeGreaterThan(0); for (const s of sent) expect(s).toMatch(/^GET \/_next\/static\/[\w./-]+\.js$/);
  await expect(page.locator(".time output")).toHaveText("30 min late"); sent.length = 0; for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft"); await expect(page.locator(".time output")).toHaveText("10 min late"); await page.waitForTimeout(1000); expect(sent).toEqual([]); // only the first time
});

test("a saved report can run no script, even one written into the file", async ({ page }, info) => {
  await page.goto("/own"); await page.waitForLoadState("networkidle"); await page.getByLabel("Day of the wave").fill("1964-03-28");
  await page.getByLabel("Gauge times, one gauge on each line").fill(LIST.replace("My secret gauge", "<img src=x onerror=window.got=1><script>window.got=1</script>")); await page.getByRole("button", { name: "Find where it started" }).click();
  const no = page.getByRole("button", { name: "No, it’s all one day" }), save = page.getByRole("button", { name: "Save the report" }); await expect(save.or(no)).toBeVisible({ timeout: 80_000 }); if (await no.isVisible()) await no.click();
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 80_000 }), save.click({ timeout: 80_000 })]), html = readFileSync(await file.path(), "utf8");
  expect(html).toContain("base-uri 'none'; form-action 'none'"); expect(html).toContain("&lt;img src=x onerror"); expect(html).not.toMatch(/<script|<img/);
  const got = async (name: string, text: string) => { const at = info.outputPath(name); writeFileSync(at, text); await page.goto(`file://${at}`); await expect(page.getByRole("heading", { name: "How far to trust it" })).toBeVisible(); return page.evaluate(() => (window as { got?: number }).got); };
  expect(await got("as-saved.html", html)).toBeUndefined();
  expect(await got("tampered.html", html.replace("<h1>", "<script>window.got=1</script><img src=x onerror=window.got=1><h1>"))).toBeUndefined();
});

test("the footer of the inner pages leaves the first page's own small print alone", async ({ page }) => {
  await page.goto("/"); expect(await page.locator(".six p.foot").evaluate((p) => [getComputedStyle(p).padding, getComputedStyle(p).fontWeight, getComputedStyle(p.querySelector("a")!).display])).toEqual(["0px", "450", "inline"]);
});

test("what the privacy page says: another site sees only the name of this one", async ({ page, context, baseURL }) => {
  let from: string | undefined; const here = new URL(baseURL!).origin;
  await context.route((url) => url.origin !== here, async (r) => { from = (await r.request().allHeaders()).referer; await r.fulfill({ contentType: "text/html", body: "ok" }); });
  await page.goto("/?wave=1762"); await page.locator('footer a[href^="https://doi.org"]').first().click();
  await expect.poll(() => from).toBe(`${here}/`);
});

test("markup in a list, a link or a file is only ever text", async ({ page }) => {
  const said = complaints(page), bad = `<img src=x onerror=window.got=1><script>window.got=1</script>`;
  for (const at of [`/?wave=${encodeURIComponent(bad)}`, `/own?wave=${encodeURIComponent(bad)}`, `/own?wave=__proto__#${encodeURIComponent(bad)}`]) { await page.goto(at); await page.waitForLoadState("networkidle"); expect(await page.locator("body").innerText()).not.toContain("onerror"); }
  const list = page.getByLabel("Gauge times, one gauge on each line"), go = page.getByRole("button", { name: "Find where it started" });
  await list.fill(`gauge,latitude,longitude,time\n${bad},999,0,1`); await go.click();
  await expect(page.getByText(bad, { exact: false }).last()).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from(`gauge,latitude,longitude,time\n${"x,1,1,1\n".repeat(70_000)}`) });
  await expect(page.getByText("That list is too big. I take up to 200 gauges, and files up to 500 KB.")).toBeVisible(); await expect(list).toHaveValue(/onerror/); // the list you had is still there
  expect(await page.evaluate(() => (window as { got?: number }).got)).toBeUndefined(); expect(said).toEqual([]);
});
