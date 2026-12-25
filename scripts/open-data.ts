/** open-data/ is a copy of parts of my data project. Nothing in it is edited here.
 *  npm run open-data:check   every copy still matches open-data/SHA256SUMS, nothing is missing or extra, and, on my own
 *                            computer, every copy equals its original byte for byte
 *  npm run open-data:copy    takes the copies again and rewrites SHA256SUMS (only works where the originals are) */
import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const OPEN = fileURLToPath(new URL("../open-data", import.meta.url)), FROM = process.env.ORPHANWAVE_DATA ?? fileURLToPath(new URL("../../_data/orphanwave", import.meta.url));
const PARTS = ["data/arrivals.csv", "data/dropped.csv", "data/events.csv", "data/split.json", "data/trial_ids.json", "docs/PREREG.md", "docs/CREDITS.md",
  "scripts", "results", "recount", "settings.json", "requirements.txt", "story/broken-clock.json", "story/scripts/broken-clock.py", "story/hide-check", "trust"];
/** Written for this folder, so there is no original to compare with. */
const MINE = ["README.md", "LICENSE-DATA.md", "SHA256SUMS"];
/** What a rerun leaves behind. */
const skip = (path: string) => /(^|[/\\])(__pycache__|\.pytest_cache|\.DS_Store|raw|work|parts|\.venv)([/\\]|$)/.test(path);

const walk = (root: string, at = root): string[] => readdirSync(at, { withFileTypes: true }).flatMap((e) => {
  const p = join(at, e.name), name = relative(root, p).split(sep).join("/");
  return skip(name) ? [] : e.isDirectory() ? walk(root, p) : [name];
});
const sum = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const copies = (root: string) => walk(root).filter((n) => !MINE.includes(n)).sort();

export function check(root = OPEN, from: string | null = existsSync(join(FROM, "data/arrivals.csv")) ? FROM : null) {
  const list = new Map(readFileSync(join(root, "SHA256SUMS"), "utf8").trim().split("\n").map((l) => [l.slice(66), l.slice(0, 64)])), here = copies(root), wrong: string[] = [];
  for (const n of list.keys()) if (!here.includes(n)) wrong.push(`${n} is missing`);
  for (const n of here) {
    if (!list.has(n)) wrong.push(`${n} is not in SHA256SUMS`);
    else if (sum(join(root, n)) !== list.get(n)) wrong.push(`${n} has changed`);
    if (from && (!existsSync(join(from, n)) || !readFileSync(join(from, n)).equals(readFileSync(join(root, n))))) wrong.push(`${n} is not the same as the original`);
  }
  if (from) for (const p of PARTS) for (const n of /\.\w+$/.test(p) ? [p] : walk(from, join(from, p))) if (!here.includes(n)) wrong.push(`${n} was not copied`);
  return { files: here.length, originals: from !== null, wrong };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "copy") {
    for (const p of PARTS) cpSync(join(FROM, p), join(OPEN, p), { recursive: true, filter: (s) => !skip(relative(FROM, s)) });
    writeFileSync(join(OPEN, "SHA256SUMS"), copies(OPEN).map((n) => `${sum(join(OPEN, n))}  ${n}\n`).join(""));
  }
  const r = check();
  for (const w of r.wrong) console.error(w);
  console.log(r.wrong.length ? `${r.wrong.length} problems` : `${r.files} files match SHA256SUMS${r.originals ? ", and every one equals its original byte for byte" : ". The originals are not on this computer, so only the sums were checked"}`);
  if (r.wrong.length) process.exitCode = 1;
}
