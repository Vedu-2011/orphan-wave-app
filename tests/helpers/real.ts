import { readFileSync } from "node:fs";
import { openU16 } from "../../src/engine/load";
import type { EventFile, NetworkFile } from "../../src/engine/messages";
import type { Settings } from "../../src/engine/types";

const file = (n: string) => new URL(`../../public/data/${n}`, import.meta.url);
const json = <T,>(n: string) => JSON.parse(readFileSync(file(n), "utf8")) as T;
export const map = (n: string) => { const b = readFileSync(file(n)); return openU16(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
export const settings = json<Settings>("settings.json"), events = json<EventFile[]>("events.json"), network = json<NetworkFile>("network.json");

