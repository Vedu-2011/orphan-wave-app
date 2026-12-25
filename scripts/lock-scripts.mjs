// Runs after the build. Lists the fingerprint of every inline script a page was built with, so the browser runs those and
// no others. vercel.json holds the rest of the rules; the fingerprints change with every build, so they can only live in the pages.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const START = "<meta charSet=\"utf-8\"/>";
const find = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".html")).map((f) => join(dir, f));
// Vercel can publish its own copy of out/, made during `next build`. Lock that copy too, or the live pages miss the rule.
// Some versions copy the files and some link to the same ones, so read every page before writing any.
const COPY = join(".next", "output", "static"), pages = find("out"), copies = existsSync(COPY) ? find(COPY) : [];
if (!pages.length) throw new Error("No pages in out/");
if (existsSync(COPY) && copies.length < pages.length) throw new Error(`${COPY} has ${copies.length} pages, out/ has ${pages.length}`);
const locked = [...pages, ...copies].map((page) => {
  const html = readFileSync(page, "utf8");
  if (html.split(START).length !== 2) throw new Error(`${page}: expected one ${START}`);
  if (html.includes("http-equiv=\"Content-Security-Policy\"")) throw new Error(`${page} is locked already`);
  // The rule has to come before the first script, or it says nothing about that script.
  if (html.indexOf("<script") < html.indexOf(START)) throw new Error(`${page}: a script comes before ${START}`);
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const prints = [...new Set(inline.map((s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`))];
  return [page, html.replace(START, () => `${START}<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${prints.join(" ")}"/>`)];
});
for (const [page, html] of locked) writeFileSync(page, html);
console.log(`Locked the scripts of ${pages.length} pages in out/ and ${copies.length} in Vercel's copy.`);
