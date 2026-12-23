import { readFileSync } from "node:fs";
export const dynamic = "force-static";
/** The table in open-data/, served as it is. */
export const GET = () => new Response(readFileSync("open-data/data/arrivals.csv"), { headers: { "content-type": "text/csv; charset=utf-8" } });
