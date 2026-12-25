// Serves the built pages with the same headers as the live site, so the browser tests run under them too.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import handler from "serve-handler";

const headers = JSON.parse(readFileSync("vercel.json", "utf8")).headers.map((h) => ({ source: "**", headers: h.headers }));
const port = Number(process.env.PORT ?? 3160);
createServer((req, res) => handler(req, res, { public: "out", trailingSlash: false, directoryListing: false, headers })).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
