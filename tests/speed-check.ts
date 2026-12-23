// CPU cost of the solver: npx vite-node is not needed, run with: npx tsx tests/speed-check.ts
import { locate } from "../src/engine/locate";
import { buildSea, tripTimes } from "../src/engine/travelTime";
import { hillySea, testSettings } from "./helpers/seas";
const cpu = <T>(name: string, f: () => T) => { const a = process.cpuUsage(), r = f(), b = process.cpuUsage(a); console.log(name, Math.round(b.user / 1000), "ms of CPU"); return r; };
const depth = hillySea(), sea = cpu("prepare sea", () => buildSea(depth));
const trips = [1, 2, 3].map((i) => cpu("one gauge", () => tripTimes(sea, 100_000 + i * 7770)));
cpu("find the start", () => locate(trips.map((trip) => ({ trip, hours: trip[120_300]! })), testSettings));
