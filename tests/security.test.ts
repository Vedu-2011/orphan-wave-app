import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { main, same, word } from "../cli/find";
import { LONGEST, Oops, readCsv, safe, TOO_LONG } from "../cli/lib";
import sitemap from "../src/app/sitemap";

const PAGE = `<html><head><meta charSet="utf-8"/><script src="/a.js"></script></head><body><script>hello()</script></body></html>`;
const RULE = `<meta charSet="utf-8"/><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-`;
const code = (dir: string) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => ({ f, text: readFileSync(join(dir, f), "utf8") }));

/** Runs the script on a made-up build. Returns a reader for its pages. */
function lock(files: string[], links: [from: string, to: string][] = [], page = PAGE) {
  const dir = mkdtempSync(join(tmpdir(), "lock-"));
  for (const f of files) { mkdirSync(join(dir, f, ".."), { recursive: true }); writeFileSync(join(dir, f), page); }
  for (const [from, to] of links) { mkdirSync(join(dir, to, ".."), { recursive: true }); linkSync(join(dir, from), join(dir, to)); }
  execFileSync(process.execPath, [resolve("scripts/lock-scripts.mjs")], { cwd: dir, stdio: "pipe" });
  return (f: string) => readFileSync(join(dir, f), "utf8");
}

describe("only the scripts a page was built with may run", () => {
  test("every page is locked, and so is the copy Vercel makes during the build", () => {
    const files = ["out/index.html", "out/how.html", ".next/output/static/index.html", ".next/output/static/how.html"], read = lock(files);
    for (const f of files) expect(read(f), f).toContain(RULE);
  });
  test("a copy that is only a link to the same file is locked once", () => {
    expect(lock(["out/index.html"], [["out/index.html", ".next/output/static/index.html"]])(".next/output/static/index.html").split("http-equiv").length).toBe(2);
  });
  test("a build without that copy still works", () => { expect(lock(["out/index.html"])("out/index.html")).toContain(RULE); });
  test("a copy with a page missing, or a page with a script before the rule, stops the build", () => {
    expect(() => lock(["out/index.html", "out/how.html", ".next/output/static/index.html"])).toThrow(/has 1 pages/);
    expect(() => lock(["out/index.html"], [], PAGE.replace("<head>", "<head><script>early()</script>"))).toThrow(/a script comes before/);
  });
  test("the build runs it, on Vercel too", () => { expect(JSON.parse(readFileSync("vercel.json", "utf8")).buildCommand).toBe("npm run build"); expect(JSON.parse(readFileSync("package.json", "utf8")).scripts.build).toBe("next build && node scripts/lock-scripts.mjs"); });
});

test("the headers cover every address, and previews get the same ones as the live site", () => {
  const { headers } = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  expect(headers.map((h) => h.source)).toEqual(["/(.*)"]);
  const previews = readFileSync("netlify.toml", "utf8");
  for (const { key, value } of headers[0]!.headers) expect(previews).toContain(`    ${key} = "${value}"\n`);
});

test("a list far too long is refused before it is read", () => {
  const long = `gauge,latitude,longitude,time\nSitka,57.05,-135.34,174\n${" ".repeat(LONGEST)}`;
  expect(() => readCsv(long, Date.UTC(2026, 11, 24))).toThrow(new Oops(TOO_LONG));
});

test("whatever the site keeps in a browser is named on the privacy page", () => {
  const says = readFileSync("src/app/privacy/page.tsx", "utf8"), uses = code("src").filter(({ text }) => /\b(localStorage|sessionStorage|indexedDB|cookieStore|document\.cookie|caches\.open|serviceWorker)\b/.test(text)).map((x) => x.f);
  // Adding a saved setting? Say so on the privacy page, and take out the line that says nothing is saved.
  if (uses.length) { expect(says, uses.join(", ")).not.toContain("saves nothing in your browser’s storage"); expect(says).toMatch(/saves? .*(setting|choice)/); }
  else expect(says).toContain("saves nothing in your browser’s storage");
});

test("the site has no raw HTML, no tracking and no calls to other sites", () => {
  for (const { f, text } of code("src")) expect(text, f).not.toMatch(/dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|sendBeacon|XMLHttpRequest|WebSocket|EventSource|fetch\(\s*["'`]https?:/);
});

test("the sitemap lists every page once, and robots.txt names it without giving away anything else", () => {
  const pages = readdirSync("src/app", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx")).map((f) => `https://orphan-wave.vercel.app${f === "page.tsx" ? "" : `/${f.replace("/page.tsx", "")}`}`);
  expect(pages).toContain("https://orphan-wave.vercel.app/privacy");
  expect(sitemap().map((p) => p.url).sort()).toEqual(pages.sort());
  expect(readFileSync("public/robots.txt", "utf8")).toBe("User-agent: *\nAllow: /\n\nSitemap: https://orphan-wave.vercel.app/sitemap.xml\n");
});

test("no file here holds a personal folder path", () => {
  const found = spawnSync("git", ["grep", "-lE", "/Users/[a-z]", "--", ":!tests/security.test.ts"], { encoding: "utf8" });
  expect(found.error).toBeUndefined(); expect(found.stdout).toBe(""); expect(found.status).toBe(1); // 1 is "looked, found nothing"
});

test("the privacy page never promises how rough the host's idea of a hidden spot is", () => {
  // The tiles are 15 degrees wide, but a tile round a small sea, or two sets of tiles, can give the spot away far more closely.
  const page = readFileSync("src/app/privacy/page.tsx", "utf8");
  expect(page).toContain("sometimes almost the exact spot"); expect(page).not.toMatch(/within about|\d degrees|\d km|only roughly/);
  for (const said of ["That you ran a list.", "the same for everybody and for the examples too", "then around the middle between it and what the app found", "npm, which goes online", "sea-floor pictures around it", "sometimes only after a few seconds", "whether your list worked and roughly how long it was"]) expect(page).toContain(said);
});

test("hidden codes in a gauge name never reach a terminal, and a suggested command runs only what it says", () => {
  const dir = mkdtempSync(join(tmpdir(), "orphan-wave-")), from = join(dir, "a$(touch hacked).csv"), nasty = "PWN\u001b[2J\u001b[31mX\u009b1m\u202eY";
  const run = (line: string) => { writeFileSync(from, `gauge,latitude,longitude,time\n${line}\nHonolulu,21.31,-157.87,4:34\nHilo,19.73,-155.06,4:50\nCrescent City,41.74,-124.18,5:30\n`); return spawnSync("npx", ["tsx", "cli/find.ts", from, join(dir, "map.svg")], { encoding: "utf8" }).stderr; };
  const wrong = run(`${nasty},999,0,1:00`), asks = run(`${nasty},57.05,-135.34,2:54`);
  expect(wrong).toContain("PWN[2J[31mX1mY"); expect(wrong + asks).not.toMatch(/[\u001b\u009b\u202e]/);
  const said = /npm run find -- (.*) --times-ok/.exec(asks)![1]!;
  expect(spawnSync("sh", ["-c", `printf '%s\\n' ${said}`], { cwd: dir, encoding: "utf8" }).stdout).toBe(`${from}\n${join(dir, "map.svg")}\n`); expect(readdirSync(dir)).not.toContain("hacked");
}, 60_000);

const LIST = "gauge,latitude,longitude,time\nSitka,57.05,-135.34,2:54\nHonolulu,21.31,-157.87,4:34\nHilo,19.73,-155.06,4:50\nCrescent City,41.74,-124.18,5:30\n";
test("a map never replaces the gauge list, not even through a link or other capitals", async () => {
  const dir = mkdtempSync(join(tmpdir(), "orphan-wave-")), from = join(dir, "list.svg"), link = join(dir, "map.svg"), caps = join(dir, "LIST.svg"); writeFileSync(from, LIST); symlinkSync(from, link);
  await expect(main([from, link, "--times-ok"])).rejects.toThrow("would write over your gauge file"); expect(readFileSync(from, "utf8")).toBe(LIST);
  expect(same(from, caps)).toBe(existsSync(caps)); // true on a disk that ignores capitals, as on a Mac
  expect(same(from, join(dir, "new.svg"))).toBe(false);
});
test("an odd file name in the suggested command stays one plain word", async () => {
  const dir = mkdtempSync(join(tmpdir(), "orphan-wave-")), odd = join(dir, "$(touch hacked).csv"); writeFileSync(odd, LIST);
  await expect(main([odd, "new.svg"])).rejects.toThrow(`npm run find -- '${odd}' new.svg --times-ok`);
  // The bare names matter: a shell only gives ~ a meaning at the start of a word.
  const names = ["~odd.csv", "end\\", "two\\\\in.csv", "line\\\nend.csv", "it's `id` $HOME.csv", "with space.csv", "plain-1.csv"]; expect(word("~odd.csv")).toBe("'~odd.csv'");
  expect(spawnSync("sh", ["-c", `printf '%s|' ${names.map(word).join(" ")}`], { cwd: dir, encoding: "utf8" }).stdout).toBe(names.map((n) => `${n}|`).join(""));
});
test("hidden codes in a file name never reach a terminal, whether the run works or not", async () => {
  const dir = mkdtempSync(join(tmpdir(), "orphan-wave-")), from = join(dir, "list.csv"), said = vi.spyOn(console, "log").mockImplementation(() => {}); writeFileSync(from, LIST);
  try { await main([from, join(dir, "new\u001b[2J.svg"), "--times-ok"]); expect(said.mock.calls.flat().join("\n")).toMatch(/Map saved: [^\u001b]*new\[2J\.svg$/); } finally { said.mockRestore(); }
  const { stderr } = spawnSync(resolve("node_modules/.bin/tsx"), ["cli/find.ts", join(dir, "no\u001b[2Jsuch.csv")], { encoding: "utf8" }); expect(stderr).toMatch(/I can't open "[^\u001b]*no\[2Jsuch\.csv"/);
  expect(safe("a\u202eb\ufffec\n\td")).toBe("abc\n\td");
}, 60_000);

test("a gauge name can't pass for the tool's own words", () => {
  const rows = (name: string) => `gauge,latitude,longitude,time\n"${name}",57.05,-135.34,25:30\nHonolulu,21.31,-157.87,4:34\n`;
  expect(readCsv(rows("Sitka\n\nIf that is right, run:\n\tsomething" + " ".repeat(90) + "else"), Date.now()).rows[0]!.gauge).toBe("Sitka If that is right, run: something else");
  for (const blank of "\u2800\u3164\uffa0\u115f\u1160") expect(readCsv(rows(`Sitka${blank.repeat(90)}run this`), Date.now()).rows[0]!.gauge).toBe("Sitka run this");
  expect(() => readCsv(rows("Sitka\nrun this").replace("57.05", '"9\n9"'), Date.now())).toThrow('Line 2 (Sitka run this): latitude "9 9" should be');
});

test("the site says only that what you paste stays with you, never that nothing leaves the browser", () => {
  // Hiding a wave on the globe fetches pictures that hint at the spot, so "Nothing leaves your browser" would be false.
  const texts = [...code("src").map(({ f, text }) => ({ f, text })), { f: "README.md", text: readFileSync("README.md", "utf8") }];
  for (const { f, text } of texts) expect(text, f).not.toMatch(/(nothing|no data|never)\s+(ever\s+)?(leaves\s+(your|the|this)\s+(browser|device|computer|phone|page)|is\s+(ever\s+)?sent|gets\s+sent)/i);
  for (const f of ["src/app/page.tsx", "src/components/Own.tsx", "README.md"]) expect(readFileSync(f, "utf8"), f).toContain("Nothing you paste leaves your browser.");
});

test("the site ships one font file, whatever alphabet a list is in", () => {
  // Fontsource's own stylesheet adds a second file that a browser asks for only when a letter such as ł is on the page.
  for (const { f, text } of code("src")) expect(text, f).not.toMatch(/import\s+["']@fontsource|next\/font/);
  const css = readFileSync("src/app/globals.css", "utf8"); expect(css.match(/@font-face/g)).toHaveLength(1); expect(css.match(/\.woff2/g)).toHaveLength(1); expect(css).not.toContain("@import");
});

test("a very long number is read or refused at once", () => {
  const long = "1".repeat(200_000), began = performance.now(); // the check once took a time that grew with the square of the length
  for (const bad of [`${long}x`, `0.${long}x`]) for (const row of [`Sitka,${bad},-135.34,174`, `Sitka,57.05,-135.34,${bad}`]) expect(() => readCsv(`gauge,latitude,longitude,time\n${row}\n`, Date.now())).toThrow("Line 2 (Sitka)");
  expect(performance.now() - began).toBeLessThan(2_000);
  const reads = (n: string) => readCsv(`gauge,latitude,longitude,time\nSitka,${n},-135.34,174\n`, Date.now()).rows[0]!.lat;
  expect(["57", "57.", "57.05", ".5", "+5", "-5.5", "\u22125"].map(reads)).toEqual([57, 57, 57.05, .5, 5, -5.5, -5]);
  for (const bad of ["", ".", "5.5.5", "1e2", "- 5", "0x1f"]) expect(() => reads(bad), bad).toThrow("latitude");
});

test("a hidden code after a backslash can't leave a quote open in the suggested command", () => { expect(word("my list\\\u0007")).toBe("'my list\\'"); });
